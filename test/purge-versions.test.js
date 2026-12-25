import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { purgeAllVersions } from '../src/lib/purge-versions.js';
import { ListObjectVersionsCommand, DeleteObjectsCommand } from '@aws-sdk/client-s3';

function makeRow(key, versionId, type = 'old-version') {
  return { key, versionId, type };
}

function makeMockClient({ pages = [], deleteErrors = [] } = {}) {
  let pageIndex = 0;
  const deletedBatches = [];
  const listRequests = [];
  return {
    deletedBatches,
    listRequests,
    send: async (cmd) => {
      if (cmd instanceof ListObjectVersionsCommand) {
        listRequests.push(cmd.input);
        const page = pages[pageIndex++] ?? { Versions: [], DeleteMarkers: [], IsTruncated: false };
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

describe('purgeAllVersions', () => {
  test('deletes all rows from a single non-truncated page', async () => {
    const initialRows = [makeRow('a.txt', 'v1'), makeRow('b.txt', 'v2')];
    const client = makeMockClient();

    const errors = await purgeAllVersions(client, {
      bucket: 'my-bucket',
      prefix: '',
      initialRows,
      nextKeyMarker: null,
      nextVersionIdMarker: null,
      isTruncated: false,
    });

    assert.deepEqual(errors, []);
    assert.equal(client.deletedBatches.length, 1);
    assert.deepEqual(client.deletedBatches[0], [
      { Key: 'a.txt', VersionId: 'v1' },
      { Key: 'b.txt', VersionId: 'v2' },
    ]);
  });

  test('fetches remaining pages before deleting when isTruncated', async () => {
    const initialRows = [makeRow('docs/a.txt', 'v1')];
    const client = makeMockClient({
      pages: [
        {
          Versions: [{ Key: 'docs/b.txt', VersionId: 'v2', IsLatest: false, Size: 0, LastModified: new Date() }],
          DeleteMarkers: [],
          IsTruncated: false,
          NextKeyMarker: null,
          NextVersionIdMarker: null,
        },
      ],
    });

    const errors = await purgeAllVersions(client, {
      bucket: 'my-bucket',
      prefix: 'docs/',
      initialRows,
      nextKeyMarker: 'docs/a.txt',
      nextVersionIdMarker: 'v1',
      isTruncated: true,
    });

    assert.deepEqual(errors, []);
    assert.equal(client.deletedBatches.length, 1);
    assert.equal(client.deletedBatches[0].length, 2);
    assert.deepEqual(client.deletedBatches[0].map((o) => o.Key).sort(), ['docs/a.txt', 'docs/b.txt']);
  });

  // BUG-088: S3 does not carry the prefix over from the page before. A follow-up request without
  // it lists, and the purge then deleted, everything in the bucket after the marker.
  test('every follow-up listing asks for the folder, with the markers of the page before', async () => {
    const page = (key, versionId, more) => ({
      Versions: [{ Key: key, VersionId: versionId, IsLatest: false }],
      IsTruncated: more,
      ...(more ? { NextKeyMarker: key, NextVersionIdMarker: versionId } : {}),
    });
    const client = makeMockClient({ pages: [page('docs/b.txt', 'v2', true), page('docs/c.txt', 'v3', false)] });

    await purgeAllVersions(client, {
      bucket: 'my-bucket',
      prefix: 'docs/',
      initialRows: [makeRow('docs/a.txt', 'v1')],
      nextKeyMarker: 'docs/a.txt',
      nextVersionIdMarker: 'v1',
      isTruncated: true,
    });

    assert.deepEqual(client.listRequests, [
      { Bucket: 'my-bucket', Prefix: 'docs/', KeyMarker: 'docs/a.txt', VersionIdMarker: 'v1' },
      { Bucket: 'my-bucket', Prefix: 'docs/', KeyMarker: 'docs/b.txt', VersionIdMarker: 'v2' },
    ]);
  });

  test('never deletes a version from outside the folder, even when the listing returns one', async () => {
    const client = makeMockClient({
      pages: [
        {
          Versions: [
            { Key: 'docs/b.txt', VersionId: 'v2', IsLatest: false },
            { Key: 'docs-old/x.txt', VersionId: 'v3', IsLatest: false },
          ],
          DeleteMarkers: [{ Key: 'z/deleted.txt', VersionId: 'v4', IsLatest: true }],
          IsTruncated: false,
        },
      ],
    });

    await purgeAllVersions(client, {
      bucket: 'my-bucket',
      prefix: 'docs/',
      initialRows: [makeRow('docs/a.txt', 'v1')],
      nextKeyMarker: 'docs/a.txt',
      nextVersionIdMarker: 'v1',
      isTruncated: true,
    });

    assert.deepEqual(client.deletedBatches.flat(), [
      { Key: 'docs/a.txt', VersionId: 'v1' },
      { Key: 'docs/b.txt', VersionId: 'v2' },
    ]);
  });

  test('batches in chunks of 1000', async () => {
    const initialRows = Array.from({ length: 1500 }, (_, i) => makeRow(`file${i}.txt`, `v${i}`));
    const client = makeMockClient();

    const errors = await purgeAllVersions(client, {
      bucket: 'b',
      prefix: '',
      initialRows,
      nextKeyMarker: null,
      nextVersionIdMarker: null,
      isTruncated: false,
    });

    assert.deepEqual(errors, []);
    assert.equal(client.deletedBatches.length, 2);
    assert.equal(client.deletedBatches[0].length, 1000);
    assert.equal(client.deletedBatches[1].length, 500);
  });

  test('returns errors from DeleteObjects API without throwing', async () => {
    const initialRows = [makeRow('bad.txt', 'v1')];
    const client = makeMockClient({ deleteErrors: [{ Key: 'bad.txt', Message: 'AccessDenied' }] });

    const errors = await purgeAllVersions(client, {
      bucket: 'b',
      prefix: '',
      initialRows,
      nextKeyMarker: null,
      nextVersionIdMarker: null,
      isTruncated: false,
    });

    assert.equal(errors.length, 1);
    assert.equal(errors[0].Key, 'bad.txt');
  });

  test('handles network error on a batch and continues as an accumulated error', async () => {
    const initialRows = Array.from({ length: 3 }, (_, i) => makeRow(`f${i}.txt`, `v${i}`));
    const failingClient = {
      deletedBatches: [],
      send: async (cmd) => {
        if (cmd instanceof ListObjectVersionsCommand) return { Versions: [], DeleteMarkers: [], IsTruncated: false };
        if (cmd instanceof DeleteObjectsCommand) throw new Error('Network timeout');
      },
    };

    const errors = await purgeAllVersions(failingClient, {
      bucket: 'b',
      prefix: '',
      initialRows,
      nextKeyMarker: null,
      nextVersionIdMarker: null,
      isTruncated: false,
    });

    assert.equal(errors.length, 1);
    assert.ok(errors[0].Message.includes('Network timeout'));
  });

  test('returns empty errors array when there are no rows to delete', async () => {
    const client = makeMockClient();
    const errors = await purgeAllVersions(client, {
      bucket: 'b',
      prefix: '',
      initialRows: [],
      nextKeyMarker: null,
      nextVersionIdMarker: null,
      isTruncated: false,
    });
    assert.deepEqual(errors, []);
    assert.equal(client.deletedBatches.length, 0);
  });
});
