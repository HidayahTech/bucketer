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
const purge = (client, prefix, shown) => purgeAllVersions(client, { bucket: 'my-bucket', prefix, loaded: shown });

describe('purgeAllVersions', () => {
  test('deletes the old versions and delete markers of a single page, never a current version', async () => {
    const a = old('a.txt', 'v1');
    const gone = { Key: 'gone.txt', VersionId: 'm1', IsLatest: true };
    const client = makeMockClient({ pages: [{ Versions: [live('a.txt', 'v2'), a], DeleteMarkers: [gone] }] });

    const result = await purge(client, '', loaded([a, gone]));

    assert.deepEqual(result, { total: 2, errors: [], changedKeys: [] });
    assert.deepEqual(client.deletedBatches, [
      [
        { Key: 'a.txt', VersionId: 'v1' },
        { Key: 'gone.txt', VersionId: 'm1' },
      ],
    ]);
  });

  // BUG-088: S3 does not carry the prefix over from the page before. A follow-up request without
  // it lists, and the purge then deleted, everything in the bucket after the marker.
  test('every listing asks for the folder, from its first page, with the markers of the page before', async () => {
    const page = (key, versionId, more) => ({
      Versions: [old(key, versionId)],
      IsTruncated: more,
      ...(more ? { NextKeyMarker: key, NextVersionIdMarker: versionId } : {}),
    });
    const client = makeMockClient({
      pages: [page('docs/a.txt', 'v1', true), page('docs/b.txt', 'v2', true), page('docs/c.txt', 'v3', false)],
    });

    const shown = loaded([old('docs/a.txt', 'v1')], { isTruncated: true, nextKeyMarker: 'docs/a.txt' });
    const result = await purge(client, 'docs/', shown);

    const Bucket = 'my-bucket';
    const Prefix = 'docs/';
    assert.deepEqual(client.listRequests, [
      { Bucket, Prefix, KeyMarker: undefined, VersionIdMarker: undefined },
      { Bucket, Prefix, KeyMarker: 'docs/a.txt', VersionIdMarker: 'v1' },
      { Bucket, Prefix, KeyMarker: 'docs/b.txt', VersionIdMarker: 'v2' },
    ]);
    assert.deepEqual(client.deleted(), ['docs/a.txt v1', 'docs/b.txt v2', 'docs/c.txt v3']);
    assert.deepEqual(result.changedKeys, [], 'pages the panel had not loaded are not "changed"');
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

  test('a listing that fails on a later page deletes nothing', async () => {
    const a = old('a.txt', 'v1');
    const client = makeMockClient({
      pages: [{ Versions: [a], IsTruncated: true, NextKeyMarker: 'a.txt' }, new Error('Network timeout')],
    });
    await assert.rejects(purge(client, '', loaded([a])), /Network timeout/);
    assert.equal(client.deletedBatches.length, 0);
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
    assert.deepEqual(await purge(client, '', loaded()), { total: 0, errors: [], changedKeys: [] });
    assert.equal(client.deletedBatches.length, 0);
  });
});
