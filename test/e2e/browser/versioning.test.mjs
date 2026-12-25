// Browser e2e — the versioning journey: on a versioned bucket, deleting a file creates a delete
// marker (the object is hidden but retained), the Hidden Versions panel surfaces it, and removing
// the marker via the panel undeletes the file. Asserts real ListObjectVersions / ListObjectsV2 state.
import { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  PutObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
  ListObjectVersionsCommand,
} from '@aws-sdk/client-s3';
import {
  scaleTimeout,
  startMock,
  startAppServer,
  connectApp,
  BUCKET,
  launchBrowser,
  newE2EContext,
  newE2EPage,
  e2eTest,
  rowAction,
} from '../harness.mjs';

let ctx, app, browser;
before(async () => {
  ctx = await startMock();
  app = await startAppServer();
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  await app?.close();
  await ctx?.mock.close();
});

async function liveKeys() {
  const r = await ctx.client.send(new ListObjectsV2Command({ Bucket: BUCKET }));
  return (r.Contents || []).map((o) => o.Key).sort();
}
async function markerCount() {
  const r = await ctx.client.send(new ListObjectVersionsCommand({ Bucket: BUCKET }));
  return (r.DeleteMarkers || []).length;
}

describe('versioning — delete marker then undelete', () => {
  e2eTest('deleting hides the file via a marker; undeleting from Hidden Versions brings it back', async () => {
    ctx.mock.reset();
    ctx.mock.configure({ bucket: BUCKET, versioning: true });
    const context = await newE2EContext(browser);
    const page = await newE2EPage(context);
    try {
      await page.goto(app.url, { waitUntil: 'domcontentloaded' });
      await connectApp(page, ctx.browserEndpoint);

      // Upload, then delete via the row → a versioned delete creates a delete marker.
      await page
        .locator('[data-testid="file-input"]')
        .setInputFiles({ name: 'v.txt', mimeType: 'text/plain', buffer: Buffer.from('keepme') });
      await page.locator('[data-testid="queue-complete"]').waitFor({ timeout: scaleTimeout(20000) });
      await page.locator('[data-testid="file-row:v.txt"]').waitFor({ timeout: scaleTimeout(10000) });

      await rowAction(page.locator('[data-testid="file-row:v.txt"]'), 'Delete…', { force: true });
      await page.locator('[data-testid="delete-confirm"]').click();
      await page.locator('[data-testid="file-row:v.txt"]').waitFor({ state: 'detached', timeout: scaleTimeout(10000) });

      // Server state: object hidden by a marker, but the version is retained.
      let deadline = Date.now() + scaleTimeout(10000);
      while ((await liveKeys()).includes('v.txt') && Date.now() < deadline) await page.waitForTimeout(150);
      assert.ok(!(await liveKeys()).includes('v.txt'), 'a versioned delete hides the file');
      assert.equal(await markerCount(), 1, 'a delete marker exists');

      // Open the Hidden Versions panel and undelete (remove the delete marker).
      // Layout A (v1.67.0): from the header's Bucket tools menu.
      await page.locator('.bucket-tools-btn').click();
      await page.locator('.bucket-tools-menu button:has-text("Hidden versions")').click();
      const undeleteBtn = page.locator('.hidden-versions button[title*="Undelete"]');
      await undeleteBtn.first().waitFor({ timeout: scaleTimeout(10000) });
      await undeleteBtn.first().click();
      // Confirm dialog → the action button reads "Undelete".
      await page.locator('.hidden-versions button:has-text("Undelete")').last().click();

      // Server state: the marker is gone and the file is current (visible) again.
      deadline = Date.now() + scaleTimeout(10000);
      while (!(await liveKeys()).includes('v.txt') && Date.now() < deadline) await page.waitForTimeout(150);
      assert.ok((await liveKeys()).includes('v.txt'), 'removing the delete marker undeletes the file');
      assert.equal(await markerCount(), 0, 'the delete marker was removed');
    } finally {
      await context.close();
    }
  });
});

// BUG-088: Purge all in a folder with more than one page of versions dropped the folder from the
// follow-up listing and permanently deleted versions and delete markers in the rest of the bucket.
describe('versioning — Purge all stays inside the open folder', () => {
  const put = (Key, text) => ctx.client.send(new PutObjectCommand({ Bucket: BUCKET, Key, Body: Buffer.from(text) }));
  // { 'key': [ids of old versions and delete markers] } for the whole bucket.
  async function hidden() {
    const r = await ctx.client.send(new ListObjectVersionsCommand({ Bucket: BUCKET }));
    return [...(r.Versions || []).filter((v) => !v.IsLatest), ...(r.DeleteMarkers || [])]
      .map((v) => `${v.Key} ${v.VersionId}`)
      .sort();
  }

  e2eTest('every page asks for the folder, and nothing outside it is deleted', async () => {
    ctx.mock.reset();
    ctx.mock.configure({ bucket: BUCKET, versioning: true });
    // Keys before, beside and after the folder, each with an old version; one deleted file outside.
    for (const key of ['a/1.txt', 'm/1.txt', 'm/2.txt', 'm/3.txt', 'm-other/1.txt', 'z/1.txt', 'z/gone.txt']) {
      await put(key, 'old');
      await put(key, 'new');
    }
    await ctx.client.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: 'z/gone.txt' }));
    await ctx.client.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: 'm/3.txt' })); // purged with its content
    const before = await hidden();
    const live = await liveKeys();
    // m/1 and m/2 hide one old version each; deleted m/3 hides two versions and its marker.
    assert.equal(before.filter((e) => e.startsWith('m/')).length, 5, 'the folder starts with 5 hidden entries');
    ctx.mock.configure({ versionPageSize: 2 });

    const context = await newE2EContext(browser);
    const page = await newE2EPage(context);
    try {
      await page.goto(app.url, { waitUntil: 'domcontentloaded' });
      await connectApp(page, ctx.browserEndpoint);
      await page.locator('[data-testid="folder-row:m"] .file-dir').click();
      await page.locator('[data-testid="file-row:1.txt"]').waitFor({ timeout: scaleTimeout(10000) });

      ctx.mock.requestLog.reset();
      await page.locator('.bucket-tools-btn').click();
      await page.locator('.bucket-tools-menu button:has-text("Hidden versions")').click();
      await page.locator('.hidden-versions-header button:has-text("Purge all")').click();
      await page.locator('.modal-actions button:has-text("Purge all")').click();
      await page.locator('.modal-actions').waitFor({ state: 'detached', timeout: scaleTimeout(10000) });

      const lists = ctx.mock.requestLog.list().filter((r) => r.isVersionList);
      assert.ok(lists.length > 1, `the purge needed more than one page (saw ${lists.length})`);
      assert.deepEqual([...new Set(lists.map((r) => r.versionListPrefix))], ['m/'], 'every page asks for the folder');

      ctx.mock.configure({ versionPageSize: 1000 });
      assert.deepEqual(
        await hidden(),
        before.filter((e) => !e.startsWith('m/')),
        'the folder is purged and everything outside it is still there',
      );
      assert.deepEqual(await liveKeys(), live, 'no current file changed and no deleted file came back');
    } finally {
      await context.close();
    }
  });
});
