// Browser e2e: staged ZIP copies no longer stay in browser storage forever (GitLab #83).
// A finished ZIP download kept its full staged copy in OPFS until the user pressed Discard
// on that job; on the operator's Firefox six copies held 348.5 GiB. Observables:
//  1. the startup sweep: a staged ZIP with no job record is gone from the OPFS listing after
//     a reload, while another feature's OPFS file on the same origin survives (presence);
//  2. the storage view: "Delete all ZIP copies" in Storage & Privacy removes every staged
//     ZIP from the OPFS listing, while the saved-connection key in localStorage and another
//     feature's OPFS file survive (presence);
//  3. QA pass 1's medium finding: a copy sent to Downloads a minute ago is not deleted on one
//     click (the browser may still be saving it); the confirm then deletes it.
//
// Timing: the app's startup sweep runs fire-and-forget on every load. Copies the view tests
// need are therefore given job records the sweep always keeps (an unfinished job, a copy sent
// a minute ago), so no load's sweep can remove them whenever it runs. CI Firefox once removed
// a job-less copy before the test looked (pipeline 420).
//
// Harness fidelity: WebKit in this harness exposes no OPFS (see storage-wipe.test.mjs), so
// these tests skip there. The "exported a day ago" half of the sweep needs a clock a day
// ahead, which this harness cannot represent; the unit tests in test/zip-prefetch.test.js
// (sweepFinishedStaging) cover it.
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

// Writes download job records into the app's own database. The app creates it on first use;
// opening Storage & Privacy reads the upload log, which is such a use, so this opens and closes
// it first. Then it waits for the store: opening a database that does not exist yet would
// create an empty one and break the app's own upgrade.
const putJobs = async (page, jobs) => {
  await page.locator('button.footer-link-btn', { hasText: 'Storage & Privacy' }).click();
  await page.locator('button', { hasText: 'Close' }).last().click();
  await page.evaluate(
    async ({ jobs, deadlineMs }) => {
      const end = Date.now() + deadlineMs;
      const open = () =>
        new Promise((resolve, reject) => {
          const req = indexedDB.open('s3browser');
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
      for (;;) {
        const dbs = await indexedDB.databases();
        if (dbs.some((d) => d.name === 's3browser')) {
          const db = await open();
          if (db.objectStoreNames.contains('bucketer_download_jobs')) {
            await new Promise((resolve, reject) => {
              const tx = db.transaction('bucketer_download_jobs', 'readwrite');
              for (const j of jobs) tx.objectStore('bucketer_download_jobs').put(j);
              tx.oncomplete = resolve;
              tx.onerror = () => reject(tx.error);
            });
            db.close();
            return;
          }
          db.close();
        }
        if (Date.now() > end) throw new Error('the app never created its database');
        await new Promise((r) => setTimeout(r, 100));
      }
    },
    { jobs, deadlineMs: scaleTimeout(8000) },
  );
};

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

async function openView(page, rows) {
  await page.locator('button.footer-link-btn', { hasText: 'Storage & Privacy' }).click();
  await page
    .locator('[data-testid="zip-copy-row"]')
    .nth(rows - 1)
    .waitFor({ timeout: scaleTimeout(8000) });
}

describe('#83 — staged ZIP copies are removed', () => {
  e2eTest(
    'after a reload, a staged ZIP whose job record is gone is deleted; another feature’s file survives',
    async (t) => {
      const context = await newE2EContext(browser);
      const page = await newE2EPage(context);
      try {
        await page.goto(app.url, { waitUntil: 'domcontentloaded' });
        if (!(await hasOpfs(page))) return t.skip('no OPFS on this lane (harness fidelity, see header)');
        // No precondition read here: this load's own sweep may already remove the copy,
        // which is the same behavior under test. seed() throws if the files can't be made.
        await seed(page, ['bucketer-zip-orphan-job.zip', 'other-feature.bin']);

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
      // Unfinished jobs: the startup sweep keeps their copies, so only the button removes them.
      await putJobs(page, [
        { id: 'a', status: 'paused', delivery: 'zip', zipName: 'a.zip' },
        { id: 'b', status: 'paused', delivery: 'zip', zipName: 'b.zip' },
      ]);
      await seed(page, ['bucketer-zip-a.zip', 'bucketer-zip-b.zip', 'other-feature.bin']);
      await page.evaluate(() => localStorage.setItem('s3b_endpoint', 'https://example.test'));

      await openView(page, 2);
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

  e2eTest('a copy sent to Downloads a minute ago is not deleted on one click; the confirm deletes it', async (t) => {
    const context = await newE2EContext(browser);
    const page = await newE2EPage(context);
    try {
      await page.goto(app.url, { waitUntil: 'domcontentloaded' });
      if (!(await hasOpfs(page))) return t.skip('no OPFS on this lane (harness fidelity, see header)');
      // Sent a minute ago: the startup sweep keeps it for a day, so only the view acts on it.
      await putJobs(page, [
        { id: 'recent', status: 'done', delivery: 'zip', zipName: 'recent.zip', exportedAt: Date.now() - 60_000 },
      ]);
      await seed(page, ['bucketer-zip-recent.zip']);

      await openView(page, 1);
      const row = page.locator('[data-testid="zip-copy-row"]');
      await page.locator('[data-testid="zip-copy-delete"]').click();
      await page.locator('[data-testid="zip-copy-delete-confirm"]').waitFor({ timeout: scaleTimeout(5000) });
      assert.deepEqual(await opfsNames(page), ['bucketer-zip-recent.zip'], 'one click deletes nothing');
      assert.ok((await row.first().textContent()).includes('may still be saving'), 'the warning names the risk');

      await page.locator('[data-testid="zip-copy-delete-confirm"]').click();
      assert.deepEqual(await waitForOpfs(page, []), [], 'the confirm deletes it');
    } finally {
      await context.close();
    }
  });
});

// #85 + #87 (QA pass 2 on MR !28): at 1280 px the ZIP table was wider than the modal body, so
// each Delete showed as "De"; and the overview's text broke mid-word ("r/emoved", "minu/tes").
// Observables, per viewport: every Delete button lies wholly inside the modal body's visible
// width (presence: the button is there and measured), and no word in the view's tables spans
// two lines, except file names (.sv-file-name: the ZIP's name and the internal
// bucketer-zip-<id>.zip), identifiers allowed to wrap on a narrow screen. Seeded with real UUID
// job ids: that long internal name is what set the table's width. The file names must still be
// there (presence), so the skip cannot hide an empty view.
describe('#85 #87 — the storage view fits the modal and breaks text between words', () => {
  const uuid = (c) => `${c}1b2c3d4-e5f6-4789-9abc-def012345678`;
  for (const [vw, vh] of [
    [1280, 800],
    [390, 844],
  ]) {
    e2eTest(`at ${vw} px every Delete is fully visible and no word breaks mid-word`, async (t) => {
      const context = await newE2EContext(browser);
      const page = await newE2EPage(context);
      try {
        await page.setViewportSize({ width: vw, height: vh });
        await page.goto(app.url, { waitUntil: 'domcontentloaded' });
        if (!(await hasOpfs(page))) return t.skip('no OPFS on this lane (harness fidelity, see header)');
        // Records the startup sweep keeps (unfinished, or sent a minute ago), with real job ids.
        await putJobs(page, [
          {
            id: uuid('a'),
            status: 'done',
            delivery: 'zip',
            zipName: 'my-bucket-photos-2026.zip',
            prefix: 'photos/2026/',
            exportedAt: Date.now() - 60_000,
          },
          { id: uuid('b'), status: 'paused', delivery: 'zip', zipName: 'c.zip', label: 'Selection (3 items)' },
          // No name of its own: the row shows the internal file name as its title.
          { id: uuid('c'), status: 'paused', delivery: 'zip' },
        ]);
        await seed(
          page,
          ['a', 'b', 'c'].map((c) => `bucketer-zip-${uuid(c)}.zip`),
        );

        await openView(page, 3);
        const res = await page.evaluate(() => {
          const body = document.querySelector('.storage-modal-body');
          const bodyRect = body.getBoundingClientRect();
          const right = bodyRect.left + body.clientWidth;
          const deletes = [...document.querySelectorAll('[data-testid="zip-copy-delete"]')].map((b) => {
            const r = b.getBoundingClientRect();
            return { text: b.textContent, inside: r.width > 0 && r.left >= bodyRect.left - 1 && r.right <= right + 1 };
          });
          const broken = [];
          for (const cell of document.querySelectorAll('.sv-table td, .sv-table th')) {
            const w = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
            for (let n = w.nextNode(); n; n = w.nextNode()) {
              if (n.parentElement.closest('.sv-file-name')) continue; // file names may wrap
              const re = /\S+/g;
              let m;
              while ((m = re.exec(n.data))) {
                const range = document.createRange();
                range.setStart(n, m.index);
                range.setEnd(n, m.index + m[0].length);
                if (new Set([...range.getClientRects()].map((x) => Math.round(x.top))).size > 1) broken.push(m[0]);
              }
            }
          }
          const names = [...document.querySelectorAll('[data-testid="zip-copy-row"] .sv-key-name')].map(
            (e) => e.textContent,
          );
          return { deletes, broken, names, scroll: [body.scrollWidth, body.clientWidth] };
        });
        assert.deepEqual(
          res.names.sort(),
          ['a', 'b', 'c'].map((c) => `bucketer-zip-${uuid(c)}.zip`),
          'each row still shows its internal file name',
        );
        assert.equal(res.deletes.length, 3, 'every row has a Delete button');
        assert.deepEqual(
          res.deletes.map((d) => d.inside),
          [true, true, true],
          `each Delete is inside the modal body (body scroll/client width ${res.scroll.join('/')})`,
        );
        assert.deepEqual(res.broken, [], 'no word in the tables breaks across lines');
      } finally {
        await context.close();
      }
    });
  }
});
