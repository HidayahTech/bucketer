// BUCK-02 (code exam 2026-12-25): connect to bucket A, switch to bucket B with the sidebar's
// form, then save the bucket under a name. The save read the form values from before the
// switch, so B's saved entry was rewritten to hold bucket A, and the live connection moved to
// A while B's files could still be on screen: a delete then removed A's file of that name.
//
// Through the real App against the repo's mock S3 server (the e2e layer's stateful mock),
// because the fault lives in App's state wiring, not in a library function. app.test.jsx
// stays network-free by design, so this has its own file.
import '../helpers/with-dom.js'; // must be first — installs DOM globals
import { indexedDB, IDBKeyRange } from 'fake-indexeddb';
global.indexedDB = indexedDB;
global.IDBKeyRange = IDBKeyRange;
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { h } from 'preact';
import { mount, fire, setInput, rowMenuItem } from '../helpers/render.js';
import { createMockS3 } from '../e2e/mock-s3/server.mjs';

const { App } = await import('../../src/components/App.jsx');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, what, ms = 8000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = fn();
    if (v) return v;
    await sleep(15);
  }
  throw new Error(`timed out waiting for: ${what}`);
}
const conns = () => JSON.parse(localStorage.getItem('s3b_connections') || '{"connections":[]}').connections;
const conn = (bucket) => conns().find((c) => c.bucket === bucket);
const obj = (body) => [
  {
    versionId: null,
    body: Buffer.from(body),
    metadata: {},
    contentType: 'text/plain',
    etag: `"${body}"`,
    lastModified: '2026-01-01T00:00:00.000Z',
  },
];

async function withApp(seed, run) {
  localStorage.clear();
  sessionStorage.clear();
  window.location.hash = '';
  const mock = createMockS3();
  const port = await mock.listen(0);
  const endpoint = `http://127.0.0.1:${port}`;
  for (const [bucket, keys] of Object.entries(seed)) {
    mock.configure({ bucket, versioning: false });
    for (const k of keys) mock.buckets.get(bucket).objects.set(k, obj(`${bucket}:${k}`));
  }
  const { cleanup } = mount(h(App, {}));
  const q = (s) => document.querySelector(s);
  const connectSplash = async (bucket) => {
    setInput(q('#cred-endpoint'), endpoint);
    setInput(q('#cred-bucket'), bucket);
    setInput(q('#cred-keyid'), 'AKIDFAKE');
    setInput(q('#cred-secretkey'), 'fakesecret');
    fire(q('button[type="submit"]'), 'click');
    await until(() => conn(bucket), `${bucket} remembered`);
  };
  const reconnectSidebar = async (bucket) => {
    fire(q('[aria-label="Open menu"]'), 'click');
    const aside = q('aside.sidebar');
    setInput(aside.querySelector('#cred-bucket'), bucket);
    fire(aside.querySelector('#cred-bucket').closest('form').querySelector('button[type="submit"]'), 'click');
    await until(() => conn(bucket), `${bucket} remembered`);
    await sleep(100);
  };
  const saveUnderName = async () => {
    fire(q('aside.sidebar .bucket-save-trigger'), 'click');
    fire(q('.bucket-save-form button[type="submit"]'), 'click');
    await sleep(400);
  };
  const keysIn = (bucket) => [...mock.buckets.get(bucket).objects.keys()].sort();
  try {
    await run({ q, connectSplash, reconnectSidebar, saveUnderName, keysIn });
  } finally {
    cleanup();
    mock.server.closeAllConnections?.();
    await mock.close();
    localStorage.clear();
    sessionStorage.clear();
  }
}

describe('App — saving a bucket after a sidebar switch (BUCK-02)', () => {
  test("the save keeps B's entry on bucket B, under B's name", async () => {
    await withApp(
      { 'bucket-a': ['a.txt'], 'bucket-b': ['b.txt'] },
      async ({ connectSplash, reconnectSidebar, saveUnderName }) => {
        await connectSplash('bucket-a');
        await reconnectSidebar('bucket-b');
        const idA = conn('bucket-a').id;
        const idB = conn('bucket-b').id;
        await saveUnderName();
        const saved = conns();
        assert.equal(saved.find((c) => c.id === idB).bucket, 'bucket-b');
        assert.match(saved.find((c) => c.id === idB).name, /bucket-b/);
        assert.equal(saved.find((c) => c.id === idA).bucket, 'bucket-a', "A's entry is untouched");
      },
    );
  });

  test('after the save, deleting a listed file removes it from B, not from A', async () => {
    // Both buckets hold same.txt and sub/x.txt, so a delete sent to the wrong bucket succeeds
    // there and shows. Before the fix, a folder visit put B's listing in the cache, the save
    // returned the page to the top of the bucket showing B's cached files, and the delete went
    // to A. With the fix the page stays in B's folder. Either way: delete the same-named file
    // the page lists, and it must leave B.
    await withApp(
      { 'bucket-a': ['same.txt', 'sub/x.txt'], 'bucket-b': ['same.txt', 'only-in-b.txt', 'sub/x.txt'] },
      async ({ q, connectSplash, reconnectSidebar, saveUnderName, keysIn }) => {
        await connectSplash('bucket-a');
        await reconnectSidebar('bucket-b');
        await until(() => q('[data-testid="file-row:only-in-b.txt"]'), "B's listing");
        fire(q('[data-testid="folder-row:sub"]'), 'click');
        await until(() => q('[data-testid="file-row:x.txt"]'), 'the subfolder');
        await saveUnderName();
        const [row, key] = q('[data-testid="file-row:x.txt"]')
          ? ['[data-testid="file-row:x.txt"]', 'sub/x.txt']
          : ['[data-testid="file-row:same.txt"]', 'same.txt'];
        fire(rowMenuItem(row, 'Delete…'), 'click');
        fire(await until(() => q('[data-testid="delete-confirm"]'), 'the delete dialog'), 'click');
        await until(() => !keysIn('bucket-b').includes(key) || !keysIn('bucket-a').includes(key), `a delete of ${key}`);
        await sleep(200);
        assert.ok(!keysIn('bucket-b').includes(key), `B's listed ${key} is deleted`);
        assert.deepEqual(keysIn('bucket-a'), ['same.txt', 'sub/x.txt'], "A's files are untouched");
      },
    );
  });
});
