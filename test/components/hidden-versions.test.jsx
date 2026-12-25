// Tests for HiddenVersions.
// The R2 provider gate is the most critical behavior: HiddenVersions must NEVER
// show a load button or make any S3 calls for R2 buckets. The client mock
// verifies no S3 call is attempted for R2 regardless of user interaction.
import '../helpers/with-dom.js';
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { h } from 'preact';
import { mount } from '../helpers/render.js';
import { HiddenVersions } from '../../src/components/HiddenVersions.jsx';

// Mock client — fails immediately if any S3 command is sent unexpectedly.
function strictMockClient() {
  return {
    send: async () => {
      throw new Error('S3 send() called unexpectedly');
    },
  };
}

// Mock client that accepts ListObjectVersionsCommand calls.
function listMockClient(response = { Versions: [], DeleteMarkers: [], IsTruncated: false }) {
  return { send: async () => response };
}

const BASE_PROPS = { bucket: 'test-bucket', prefix: '', client: null };

describe('HiddenVersions — R2 provider gate', () => {
  test('shows the R2 not-supported message for R2 provider', () => {
    const { text, cleanup } = mount(h(HiddenVersions, { ...BASE_PROPS, provider: 'r2', client: strictMockClient() }));
    assert.ok(
      text().toLowerCase().includes('r2') && text().toLowerCase().includes('versioning'),
      'must show a message explaining R2 does not support versioning',
    );
    cleanup();
  });

  test('does NOT render a load/reveal button for R2', () => {
    const { query, cleanup } = mount(h(HiddenVersions, { ...BASE_PROPS, provider: 'r2', client: strictMockClient() }));
    const buttons = [...document.querySelectorAll('button')];
    const loadBtn = buttons.find((b) => /load|show|reveal|version/i.test(b.textContent));
    assert.equal(loadBtn, undefined, 'no load/reveal button should exist for R2');
    cleanup();
  });

  test('does NOT make any S3 calls for R2 (gate prevents all access)', () => {
    // strictMockClient throws on any send() — if no error, no S3 call was made.
    assert.doesNotThrow(() => {
      const { cleanup } = mount(h(HiddenVersions, { ...BASE_PROPS, provider: 'r2', client: strictMockClient() }));
      cleanup();
    });
  });
});

describe('HiddenVersions — non-R2 providers initial state', () => {
  test('does NOT show the R2 not-supported message for B2', () => {
    const { text, cleanup } = mount(h(HiddenVersions, { ...BASE_PROPS, provider: 'b2', client: listMockClient() }));
    assert.ok(!text().includes('R2 does not support'), 'B2 must not show the R2 not-supported message');
    cleanup();
  });

  test('shows a button to load/reveal hidden versions for non-R2 providers', () => {
    const { query, cleanup } = mount(h(HiddenVersions, { ...BASE_PROPS, provider: 'b2', client: listMockClient() }));
    const buttons = [...document.querySelectorAll('button')];
    const loadBtn = buttons.find((b) => /load|show|reveal|version|hidden/i.test(b.textContent));
    assert.ok(loadBtn, 'a load/reveal button should exist for B2 before versions are loaded');
    cleanup();
  });

  test('starts with no version rows (rows are null until loaded)', () => {
    const { query, cleanup } = mount(
      h(HiddenVersions, { ...BASE_PROPS, provider: 'wasabi', client: listMockClient() }),
    );
    // Before loading, no table rows or version items should be visible
    assert.equal(query('table'), null, 'no table should be rendered in the initial unloaded state');
    cleanup();
  });

  test('non-R2 component renders for Wasabi, AWS, and MinIO providers', () => {
    for (const provider of ['wasabi', 'aws', 'minio', 'generic']) {
      const { text, cleanup } = mount(h(HiddenVersions, { ...BASE_PROPS, provider, client: listMockClient() }));
      assert.ok(!text().includes('R2 does not support'), `provider '${provider}' must not show the R2 gate message`);
      cleanup();
    }
  });
});

// Layout A (v1.67.0): Bucket tools ▾ → Hidden versions loads the panel without its own button.
describe('HiddenVersions — requestKey', () => {
  test('a non-zero requestKey loads the versions; 0 does not', async () => {
    let sends = 0;
    const client = {
      send: async () => {
        sends++;
        return { Versions: [], DeleteMarkers: [], IsTruncated: false };
      },
    };
    const idle = mount(h(HiddenVersions, { ...BASE_PROPS, provider: 'b2', client, requestKey: 0 }));
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(sends, 0, 'requestKey 0 makes no request');
    idle.cleanup();

    const { text, cleanup } = mount(h(HiddenVersions, { ...BASE_PROPS, provider: 'b2', client, requestKey: 1 }));
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(sends, 1, 'requestKey 1 lists the versions once');
    assert.ok(text().includes('Hidden versions'), 'the panel is open');
    cleanup();
  });

  test('for R2 a request still makes no S3 call', async () => {
    const { text, cleanup } = mount(
      h(HiddenVersions, { ...BASE_PROPS, provider: 'r2', client: strictMockClient(), requestKey: 1 }),
    );
    await new Promise((r) => setTimeout(r, 0));
    assert.ok(text().includes('R2 does not support'));
    cleanup();
  });
});

// BUG-089: the dialog said purging "will undelete" deleted files. It destroys them: the marker and
// every version under it go. The words must name the place, what goes, and that it is final.
describe('HiddenVersions — what the Purge all dialog says', () => {
  const page = (IsTruncated) => ({
    Versions: [{ Key: 'docs/a.txt', VersionId: 'v1', IsLatest: false, Size: 1 }],
    DeleteMarkers: [{ Key: 'docs/gone.txt', VersionId: 'm1', IsLatest: true }],
    IsTruncated,
  });
  const tick = () => new Promise((r) => setTimeout(r, 0));
  async function dialogText(prefix, IsTruncated = false) {
    const client = listMockClient(page(IsTruncated));
    const { cleanup } = mount(h(HiddenVersions, { ...BASE_PROPS, prefix, provider: 'b2', client, requestKey: 1 }));
    await tick();
    const button = [...document.querySelectorAll('.hidden-versions-header button')].find((b) =>
      b.textContent.startsWith('Purge all'),
    );
    button.click();
    await tick();
    const text = document.querySelector('.modal-body').textContent.replace(/\s+/g, ' ');
    cleanup();
    return text;
  }

  test('says deleted files are gone for good, never that they come back', async () => {
    const text = await dialogText('docs/');
    assert.doesNotMatch(text, /will undelete|reappear/i);
    assert.match(text, /deleted files.*permanently|permanently.*deleted files/i);
    assert.match(text, /can.t be undone/i);
    assert.match(text, /current version/i);
  });

  test('names the bucket and the folder, and says when more than the loaded rows go', async () => {
    const text = await dialogText('docs/', true);
    assert.ok(text.includes('test-bucket'), text);
    assert.ok(text.includes('docs/'), text);
    assert.match(text, /subfolders/);
    assert.match(text, /not loaded yet/);
  });

  test('at the top of the bucket it says the whole bucket', async () => {
    assert.match(await dialogText(''), /whole bucket/i);
  });
});

// BUG-090: after an Undelete the restored content is the file's CURRENT version, but the panel kept
// its row as an "Old version", and Purge all deleted what the rows said: the restored file.
describe('HiddenVersions — Undelete, then Purge all', () => {
  const tick = () => new Promise((r) => setTimeout(r, 0));
  // A bucket that answers from its state, newest version first within a key.
  function bucketClient(entries, { failDeletes = false } = {}) {
    let state = entries;
    const same = (a) => (b) => a.Key === b.Key && a.VersionId === b.VersionId;
    return {
      set: (entries) => (state = entries),
      left: () => state.map((e) => `${e.Key} ${e.VersionId}`),
      send: async (cmd) => {
        const { Key, VersionId, Delete } = cmd.input;
        if (cmd.constructor.name === 'ListObjectVersionsCommand') {
          const seen = new Set();
          const all = state.map((e) => {
            const IsLatest = !seen.has(e.Key);
            seen.add(e.Key);
            return { ...e, IsLatest };
          });
          return {
            Versions: all.filter((e) => !e.marker),
            DeleteMarkers: all.filter((e) => e.marker),
            IsTruncated: false,
          };
        }
        if (Delete && failDeletes) throw new Error('connection lost');
        const gone = Delete ? Delete.Objects : [{ Key, VersionId }];
        state = state.filter((e) => !gone.some(same(e)));
        return {};
      },
    };
  }
  const click = async (selector, label) => {
    const button = [...document.querySelectorAll(selector)].find((b) => (b.title || b.textContent).startsWith(label));
    assert.ok(button, `no "${label}" button`);
    button.click();
    await tick();
    await tick();
  };

  test('the restored file survives, and its live version is no longer offered for deletion', async () => {
    const client = bucketClient([
      { Key: 'docs/back.txt', VersionId: 'marker', marker: true },
      { Key: 'docs/back.txt', VersionId: 'content' },
      { Key: 'docs/other.txt', VersionId: 'new' },
      { Key: 'docs/other.txt', VersionId: 'old' },
    ]);
    const { cleanup, queryAll } = mount(
      h(HiddenVersions, { ...BASE_PROPS, prefix: 'docs/', provider: 'b2', client, requestKey: 1 }),
    );
    await tick();
    await click('.hidden-versions tbody button', 'Undelete');
    await click('.modal-actions button', 'Undelete');
    assert.deepEqual(
      queryAll('tbody .file-name').map((e) => e.title),
      ['docs/other.txt'],
      'only what is still hidden is listed',
    );

    await click('.hidden-versions-header button', 'Purge all');
    await click('.modal-actions button', 'Purge all');
    assert.deepEqual(client.left(), ['docs/back.txt content', 'docs/other.txt new']);
    cleanup();
  });

  const OLD_AND_DELETED = [
    { Key: 'docs/back.txt', VersionId: 'marker', marker: true },
    { Key: 'docs/back.txt', VersionId: 'content' },
    { Key: 'docs/other.txt', VersionId: 'new' },
    { Key: 'docs/other.txt', VersionId: 'old' },
  ];
  async function openPanel(client) {
    const view = mount(h(HiddenVersions, { ...BASE_PROPS, prefix: 'docs/', provider: 'b2', client, requestKey: 1 }));
    await tick();
    await click('.hidden-versions-header button', 'Purge all');
    return view;
  }

  test('a file brought back elsewhere after the list loaded is left alone and named', async () => {
    const client = bucketClient(OLD_AND_DELETED);
    const { cleanup, query } = await openPanel(client);
    client.set(OLD_AND_DELETED.slice(1));
    await click('.modal-actions button', 'Purge all');
    assert.deepEqual(client.left(), ['docs/back.txt content', 'docs/other.txt new']);
    assert.match(query('.banner').textContent, /^1 file changed .* left it alone: back\.txt\.$/);
    cleanup();
  });

  test('a failed delete says how many of how many are still there, and keeps listing them', async () => {
    const client = bucketClient(OLD_AND_DELETED, { failDeletes: true });
    const { cleanup, query, queryAll } = await openPanel(client);
    await click('.modal-actions button', 'Purge all');
    assert.match(query('.modal-error').textContent, /^3 of 3 versions could not be deleted.*connection lost/);
    assert.equal(queryAll('tbody .file-row').length, 3);
    cleanup();
  });

  test('a purge that stops partway says so and lists what is left', async () => {
    const client = bucketClient(OLD_AND_DELETED);
    const { cleanup, query, queryAll } = await openPanel(client);
    const send = client.send;
    let lists = 0;
    client.send = async (cmd) => {
      if (cmd.constructor.name === 'ListObjectVersionsCommand' && ++lists <= 2) {
        if (lists === 2) throw new Error('connection lost');
        // The first page: back.txt whole, and the start of other.txt.
        const all = await send(cmd);
        return {
          ...all,
          Versions: all.Versions.slice(0, 2),
          IsTruncated: true,
          NextKeyMarker: 'docs/other.txt',
          NextVersionIdMarker: 'new',
        };
      }
      return send(cmd);
    };
    await click('.modal-actions button', 'Purge all');
    assert.match(query('.modal-error').textContent, /stopped before the end.*connection lost/);
    assert.deepEqual(client.left(), ['docs/other.txt new', 'docs/other.txt old']);
    assert.equal(queryAll('tbody .file-row').length, 1, 'the panel lists what is left');
    cleanup();
  });

  test('Escape does not hide a purge that is still running', async () => {
    const client = bucketClient(OLD_AND_DELETED);
    let finish;
    const send = client.send;
    const { cleanup, query } = await openPanel(client);
    client.send = (cmd) => new Promise((resolve) => (finish = resolve)).then(() => send(cmd));
    [...document.querySelectorAll('.modal-actions button')].at(-1).click();
    await tick();
    query('.modal-dialog').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await tick();
    assert.ok(query('.modal-dialog'), 'the dialog stays until the purge ends');
    client.send = send;
    finish();
    await tick();
    cleanup();
  });
});
