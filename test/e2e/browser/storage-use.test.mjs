// Browser e2e: staged ZIP copies no longer stay in browser storage forever (GitLab #83).
// A finished ZIP download kept its full staged copy in OPFS until the user pressed Discard
// on that job; on the operator's Firefox six copies held 348.5 GiB. Observables:
//  1. the startup sweep: a staged ZIP with no job record is gone from the OPFS listing after
//     a reload, while another feature's OPFS file on the same origin survives (presence);
//  2. the storage view: "Delete all ZIP copies" in Storage & Privacy removes every staged
//     ZIP from the OPFS listing, while the saved-connection key in localStorage and another
//     feature's OPFS file survive (presence).
//
// Harness fidelity: WebKit in this harness exposes no OPFS (see storage-wipe.test.mjs), so
// both tests skip there. The "exported a day ago" half of the sweep needs a job record and a
// clock a day ahead, which this harness cannot represent; it is covered by the unit tests in
// test/zip-prefetch.test.js (sweepFinishedStaging) only.
import { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { scaleTimeout, startAppServer, launchBrowser, newE2EContext, newE2EPage, e2eTest } from '../harness.mjs';

let app, browser;
before(async () => {
  app = await startAppServer();
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  await app?.close();
});

const opfsNames = (page) =>
  page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const out = [];
    for await (const name of root.keys()) out.push(name);
    return out.sort();
  });

const seed = (page, names) =>
  page.evaluate(async (names) => {
    const root = await navigator.storage.getDirectory();
    for (const name of names) {
      const w = await (await root.getFileHandle(name, { create: true })).createWritable();
      await w.write('staged object bytes');
      await w.close();
    }
  }, names);

async function waitForOpfs(page, want) {
  const deadline = Date.now() + scaleTimeout(8000);
  let got = await opfsNames(page);
  while (JSON.stringify(got) !== JSON.stringify(want) && Date.now() < deadline) {
    await page.waitForTimeout(100);
    got = await opfsNames(page);
  }
  return got;
}

const hasOpfs = (page) => page.evaluate(() => typeof navigator.storage?.getDirectory === 'function');

describe('#83 — staged ZIP copies are removed', () => {
  e2eTest(
    'after a reload, a staged ZIP whose job record is gone is deleted; another feature’s file survives',
    async (t) => {
      const context = await newE2EContext(browser);
      const page = await newE2EPage(context);
      try {
        await page.goto(app.url, { waitUntil: 'domcontentloaded' });
        if (!(await hasOpfs(page))) return t.skip('no OPFS on this lane (harness fidelity, see header)');
        await seed(page, ['bucketer-zip-orphan-job.zip', 'other-feature.bin']);
        assert.deepEqual(await opfsNames(page), ['bucketer-zip-orphan-job.zip', 'other-feature.bin'], 'precondition');

        await page.reload({ waitUntil: 'domcontentloaded' });
        const got = await waitForOpfs(page, ['other-feature.bin']);
        assert.deepEqual(got, ['other-feature.bin'], 'the left-over ZIP copy is gone and the foreign file survives');
      } finally {
        await context.close();
      }
    },
  );

  e2eTest('Delete all ZIP copies removes every staged ZIP and keeps the saved connection', async (t) => {
    const context = await newE2EContext(browser);
    const page = await newE2EPage(context);
    try {
      await page.goto(app.url, { waitUntil: 'domcontentloaded' });
      if (!(await hasOpfs(page))) return t.skip('no OPFS on this lane (harness fidelity, see header)');
      // The startup sweep would remove job-less copies on its own; let it finish on a
      // sentinel first, so what is left for the view is the button's doing alone.
      await seed(page, ['bucketer-zip-sentinel.zip']);
      await page.reload({ waitUntil: 'domcontentloaded' });
      assert.deepEqual(await waitForOpfs(page, []), [], 'precondition: the startup sweep has run');
      await seed(page, ['bucketer-zip-a.zip', 'bucketer-zip-b.zip', 'other-feature.bin']);
      await page.evaluate(() => localStorage.setItem('s3b_endpoint', 'https://example.test'));

      await page.locator('button.footer-link-btn', { hasText: 'Storage & Privacy' }).click();
      await page
        .locator('[data-testid="zip-copy-row"]')
        .nth(1)
        .waitFor({ timeout: scaleTimeout(8000) });
      assert.equal(await page.locator('[data-testid="zip-copy-row"]').count(), 2, 'the view lists both copies');
      await page.locator('[data-testid="zip-delete-all"]').click();
      await page.locator('[data-testid="zip-delete-all-confirm"]').click();

      const got = await waitForOpfs(page, ['other-feature.bin']);
      assert.deepEqual(got, ['other-feature.bin'], 'every ZIP copy is gone; the foreign file survives');
      assert.equal(
        await page.evaluate(() => localStorage.getItem('s3b_endpoint')),
        'https://example.test',
        'the saved connection is kept',
      );
    } finally {
      await context.close();
    }
  });
});
