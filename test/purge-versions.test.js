import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { purgeAllVersions } from '../src/lib/purge-versions.js';
import { ListObjectVersionsCommand, DeleteObjectsCommand } from '@aws-sdk/client-s3';

const old = (Key, VersionId) => ({ Key, VersionId, IsLatest: false });
const live = (Key, VersionId) => ({ Key, VersionId, IsLatest: true });
const row = ({ Key, VersionId }) => ({ key: Key, versionId: VersionId });
// What the panel showed: these entries, and by default no further page.
const loaded = (entries = [], more = {}) => ({
  rows: entries.map(row),
  isTruncated: false,
  nextKeyMarker: null,
  ...more,
});

// Answers the listings with `pages` in order and records every request.
function makeMockClient({ pages = [{}], deleteErrors = [] } = {}) {
  const deletedBatches = [];
  const listRequests = [];
  return {
    deletedBatches,
    listRequests,
    deleted: () => deletedBatches.flat().map((o) => `${o.Key} ${o.VersionId}`),
    send: async (cmd) => {
      if (cmd instanceof ListObjectVersionsCommand) {
        const page = pages[listRequests.length];
        listRequests.push(cmd.input);
        if (page instanceof Error) throw page;
        assert.ok(page, 'listed more pages than there are');
        return page;
      }
      if (cmd instanceof DeleteObjectsCommand) {
        deletedBatches.push(cmd.input.Delete.Objects);
        return { Errors: deleteErrors.splice(0, 1) };
      }
      throw new Error(`Unexpected command: ${cmd.constructor.name}`);
    },
  };
}

// A bucket with state: entries are 'key versionId', newest first within a key; an id "marker" is a
// delete marker. Lists `pageSize` entries at a time like S3, where a marker that is gone is refused.
function makeBucket(entries, { pageSize }) {
  let state = entries.map((e) => ({ Key: e.split(' ')[0], VersionId: e.split(' ')[1] }));
  const id = (e) => `${e.Key} ${e.VersionId}`;
  const bucket = {
    lists: [],
    batches: [],
    beforeList: () => {},
    beforeDelete: () => {},
    remove: (entry) => (state = state.filter((e) => id(e) !== entry)),
    left: () => state.map(id).sort(),
    send: async (cmd) => {
      if (cmd instanceof DeleteObjectsCommand) {
        const ids = cmd.input.Delete.Objects.map(id);
        bucket.batches.push(ids);
        bucket.beforeDelete(bucket.batches.length);
        ids.forEach(bucket.remove);
        return {};
      }
      const { Prefix = '', KeyMarker, VersionIdMarker } = cmd.input;
      bucket.lists.push(cmd.input);
      assert.ok(bucket.lists.length < 100, 'the purge lists without end');
      bucket.beforeList(bucket.lists.length);
      const all = state
        .map((e) => ({ ...e, IsLatest: state.find((x) => x.Key === e.Key) === e }))
        .sort((a, b) => (a.Key === b.Key ? 0 : a.Key < b.Key ? -1 : 1))
        .filter((e) => e.Key.startsWith(Prefix));
      let start = 0;
      if (VersionIdMarker) {
        start = all.findIndex((e) => id(e) === `${KeyMarker} ${VersionIdMarker}`) + 1;
        assert.ok(start > 0, `the version marker ${KeyMarker} ${VersionIdMarker} was deleted`);
      } else if (KeyMarker) {
        start = all.filter((e) => e.Key <= KeyMarker).length;
      }
      const page = all.slice(start, start + pageSize);
      const IsTruncated = start + pageSize < all.length;
      return {
        Versions: page.filter((e) => e.VersionId !== 'marker'),
        DeleteMarkers: page.filter((e) => e.VersionId === 'marker'),
        IsTruncated,
        ...(IsTruncated ? { NextKeyMarker: page.at(-1).Key, NextVersionIdMarker: page.at(-1).VersionId } : {}),
      };
    },
  };
  return bucket;
}

const purge = (client, prefix, shown) => purgeAllVersions(client, { bucket: 'my-bucket', prefix, loaded: shown });

describe('purgeAllVersions', () => {
  test('deletes the old versions and delete markers of a single page, never a current version', async () => {
    const a = old('a.txt', 'v1');
    const gone = { Key: 'gone.txt', VersionId: 'm1', IsLatest: true };
    const client = makeMockClient({ pages: [{ Versions: [live('a.txt', 'v2'), a], DeleteMarkers: [gone] }] });

    const result = await purge(client, '', loaded([a, gone]));

    assert.deepEqual(result, { total: 2, errors: [], changedKeys: [], listError: null });
    assert.deepEqual(client.deletedBatches, [
      [
        { Key: 'a.txt', VersionId: 'v1' },
        { Key: 'gone.txt', VersionId: 'm1' },
      ],
    ]);
  });

  // BUG-088: S3 does not carry the prefix over from the page before. A follow-up request without
  // it lists, and the purge then deleted, everything in the bucket after the marker.
  test('every listing asks for the folder, and nothing outside it is deleted', async () => {
    const inside = ['a', 'b', 'c', 'd', 'e'].flatMap((n) => [`docs/${n}.txt new`, `docs/${n}.txt old`]);
    const outside = ['a.txt new', 'a.txt old', 'docs-old/x.txt new', 'docs-old/x.txt old', 'z.txt marker', 'z.txt v1'];
    const client = makeBucket([...inside, ...outside], { pageSize: 3 });
    const result = await purge(client, 'docs/', loaded([], { isTruncated: true, nextKeyMarker: 'docs/' }));

    assert.ok(client.lists.length > 2, 'more than one page');
    assert.deepEqual([...new Set(client.lists.map((l) => l.Prefix))], ['docs/']);
    assert.deepEqual(client.left(), [...inside.filter((e) => e.endsWith('new')), ...outside].sort());
    assert.deepEqual(result, { total: 5, errors: [], changedKeys: [], listError: null });
  });

  test('never deletes a version from outside the folder, even when the listing returns one', async () => {
    const inside = old('docs/b.txt', 'v2');
    const client = makeMockClient({
      pages: [
        {
          Versions: [inside, old('docs-old/x.txt', 'v3')],
          DeleteMarkers: [{ Key: 'z/deleted.txt', VersionId: 'v4', IsLatest: true }],
        },
      ],
    });
    await purge(client, 'docs/', loaded([inside]));
    assert.deepEqual(client.deleted(), ['docs/b.txt v2']);
  });

  test('a first listing that fails deletes nothing', async () => {
    const client = makeMockClient({ pages: [new Error('Network timeout')] });
    await assert.rejects(purge(client, '', loaded([old('a.txt', 'v1')])), /Network timeout/);
    assert.equal(client.deletedBatches.length, 0);
  });

  test('a later listing that fails stops the purge and says so, with what was done', async () => {
    const client = makeBucket(['a new', 'a old', 'b new', 'b old', 'c new', 'c old'], { pageSize: 3 });
    client.beforeList = (n) => {
      if (n === 2) throw new Error('Network timeout');
    };
    const { total, errors, listError } = await purge(client, '', loaded([], { isTruncated: true, nextKeyMarker: '' }));
    assert.equal(listError.message, 'Network timeout');
    assert.equal(total, 1);
    assert.deepEqual(errors, []);
    assert.deepEqual(client.left(), ['a new', 'b new', 'b old', 'c new', 'c old']);
  });

  // BUG-092: the whole folder was listed before the first delete, so a file brought back meanwhile
  // was still deleted as an "old version". Each page is now deleted right after it is listed.
  describe('a file brought back while the purge runs', () => {
    const names = ['a', 'b', 'c', 'd', 'e', 'f'];
    const deletedFiles = names.flatMap((n) => [`${n} marker`, `${n} content`]);

    for (const pageSize of [3, 4, 5]) {
      test(`survives from the first delete on, ${pageSize} entries a page`, async () => {
        const client = makeBucket(deletedFiles, { pageSize });
        client.beforeDelete = (n) => {
          if (n === 1) for (const k of ['c', 'f']) client.remove(`${k} marker`);
        };
        await purge(client, '', loaded([], { isTruncated: true, nextKeyMarker: '' }));
        assert.deepEqual(client.left(), ['c content', 'f content'], 'both restored files, and nothing else');
      });
    }

    test('is named when the panel had shown it as deleted', async () => {
      const client = makeBucket(deletedFiles, { pageSize: 4 });
      client.beforeDelete = (n) => {
        if (n === 1) client.remove('f marker');
      };
      const shown = loaded(deletedFiles.map((e) => ({ Key: e.split(' ')[0], VersionId: e.split(' ')[1] })));
      const { changedKeys } = await purge(client, '', shown);
      assert.deepEqual(client.left(), ['f content']);
      assert.deepEqual(changedKeys, ['f']);
    });
  });

  test('a file cut by the end of a page is deleted in one batch, its marker with its content', async () => {
    const client = makeBucket(['a new', 'a old', 'b marker', 'b v2', 'b v1', 'c new', 'c old'], { pageSize: 4 });
    await purge(client, '', loaded([], { isTruncated: true, nextKeyMarker: '' }));
    const withB = client.batches.filter((batch) => batch.some((e) => e.startsWith('b ')));
    assert.equal(withB.length, 1);
    assert.deepEqual(withB[0].filter((e) => e.startsWith('b ')).sort(), ['b marker', 'b v1', 'b v2']);
    assert.deepEqual(client.left(), ['a new', 'c new']);
  });

  test('one file with more versions than a page holds is purged whole', async () => {
    const versions = Array.from({ length: 11 }, (_, i) => `big v${String(11 - i).padStart(2, '0')}`);
    const client = makeBucket(['a new', 'a old', ...versions, 'c new', 'c old'], { pageSize: 3 });
    const { total } = await purge(client, '', loaded([], { isTruncated: true, nextKeyMarker: '' }));
    assert.deepEqual(client.left(), ['a new', 'big v11', 'c new']);
    assert.equal(total, 12);
  });

  // BUG-090: the rows can be older than the bucket. They are compared against, never deleted from.
  describe('files that changed after the panel loaded are left alone and reported', () => {
    const content = 'v1';
    const other = old('other.txt', 'o1');
    async function purgeNow(shown, now) {
      const client = makeMockClient({ pages: [{ ...now, Versions: [...(now.Versions || []), other] }] });
      const { changedKeys } = await purge(client, '', loaded([...shown, other]));
      assert.deepEqual(client.deleted(), ['other.txt o1'], 'only the unchanged file is purged');
      assert.deepEqual(changedKeys, ['f.txt']);
    }
    const deletedFile = [old('f.txt', 'marker'), old('f.txt', content)];

    test('brought back', () => purgeNow(deletedFile, { Versions: [live('f.txt', content)] }));
    test('brought back, then overwritten', () =>
      purgeNow(deletedFile, { Versions: [live('f.txt', 'v2'), old('f.txt', content)] }));
    test('deleted since', () =>
      purgeNow([], {
        Versions: [old('f.txt', content)],
        DeleteMarkers: [{ Key: 'f.txt', VersionId: 'marker', IsLatest: true }],
      }));
    test('overwritten since', () => purgeNow([], { Versions: [live('f.txt', 'v2'), old('f.txt', content)] }));
  });

  test('a file split across the end of the loaded page is purged whole', async () => {
    const [v3, v2, v1] = ['v3', 'v2', 'v1'].map((v) => old('f.txt', v));
    const client = makeMockClient({ pages: [{ Versions: [v3, v2, v1] }] });
    const { changedKeys } = await purge(client, '', loaded([v3], { isTruncated: true, nextKeyMarker: 'f.txt' }));
    assert.deepEqual(client.deleted(), ['f.txt v3', 'f.txt v2', 'f.txt v1']);
    assert.deepEqual(changedKeys, []);
  });

  test('keys compare in S3 order, so an unloaded emoji name after U+FFxx is not "changed"', async () => {
    const last = old('\uFF21.txt', 'v1');
    const emoji = old('\u{1F600}.txt', 'v1'); // after U+FF21 on S3, before it in a JS string compare
    const client = makeMockClient({ pages: [{ Versions: [last, emoji] }] });
    const shown = loaded([last], { isTruncated: true, nextKeyMarker: last.Key });
    assert.deepEqual((await purge(client, '', shown)).changedKeys, []);
    assert.equal(client.deleted().length, 2);
  });

  test('batches in chunks of 1000', async () => {
    const entries = Array.from({ length: 1500 }, (_, i) => old(`file${i}.txt`, `v${i}`));
    const client = makeMockClient({ pages: [{ Versions: entries }] });
    assert.deepEqual((await purge(client, '', loaded(entries))).errors, []);
    assert.deepEqual(
      client.deletedBatches.map((b) => b.length),
      [1000, 500],
    );
  });

  test('returns errors from DeleteObjects API without throwing', async () => {
    const bad = old('bad.txt', 'v1');
    const client = makeMockClient({
      pages: [{ Versions: [bad] }],
      deleteErrors: [{ Key: 'bad.txt', Message: 'AccessDenied' }],
    });
    const { errors } = await purge(client, '', loaded([bad]));
    assert.deepEqual(errors, [{ Key: 'bad.txt', Message: 'AccessDenied' }]);
  });

  test('a batch lost to the network counts every version in it, and the next batch still runs', async () => {
    const entries = Array.from({ length: 1500 }, (_, i) => old(`f${i}.txt`, `v${i}`));
    const client = makeMockClient({ pages: [{ Versions: entries }] });
    const send = client.send;
    let deletes = 0;
    client.send = async (cmd) => {
      if (cmd instanceof DeleteObjectsCommand && ++deletes === 1) throw new Error('Network timeout');
      return send(cmd);
    };
    const { total, errors } = await purge(client, '', loaded(entries));
    assert.equal(total, 1500);
    assert.equal(errors.length, 1000);
    assert.deepEqual(errors[0], { Key: 'f0.txt', VersionId: 'v0', Message: 'Network timeout' });
    assert.equal(client.deleted().length, 500);
  });

  test('sends no delete when nothing is hidden', async () => {
    const client = makeMockClient({ pages: [{ Versions: [live('a.txt', 'v1')] }] });
    assert.deepEqual(await purge(client, '', loaded()), { total: 0, errors: [], changedKeys: [], listError: null });
    assert.equal(client.deletedBatches.length, 0);
  });
});
