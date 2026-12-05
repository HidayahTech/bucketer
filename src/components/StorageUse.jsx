// Copyright (C) 2026 HidayahTech, LLC
// Storage & Privacy: "Browser storage use" (#83).
//
// Shows how much of the browser's storage Bucketer takes and what for, and deletes staged
// ZIP copies without touching connections or settings. A finished ZIP download used to
// keep its staged copy forever (348.5 GiB in six files on the operator's Firefox,
// 2026-12-04), and nothing in the app showed it. The browser's own total comes from
// navigator.storage.estimate(); the ZIP copies are measured file by file, so they stay
// right even when the browser's total is not.
//
// All I/O goes through `deps` (getOpfsRoot, estimate, loadJob, deleteJob, activeZipJobIds,
// countDownloadJobs, countMoveJobs, countScans, clearScans) so the component is testable
// without OPFS or IndexedDB; StorageModal supplies the real ones.
import { useState, useEffect } from 'preact/hooks';
import { formatBytes } from '../lib/format.js';
import { listAppOpfsFiles, deleteAppOpfsFile, STAGING_KEEP_AFTER_EXPORT_MS } from '../lib/zip-prefetch.js';
import { JOB_STATUS } from '../lib/download-records.js';

// Rough byte size of this origin's localStorage (UTF-16: two bytes a character).
function localStorageBytes() {
  let n = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      n += (k.length + (localStorage.getItem(k) ?? '').length) * 2;
    }
  } catch {
    /* storage blocked */
  }
  return n;
}

const safe = async (fn, fallback) => {
  try {
    return await fn();
  } catch {
    return fallback;
  }
};

async function loadUse(deps) {
  const root = await safe(() => deps.getOpfsRoot(), null);
  const files = root ? await listAppOpfsFiles(root) : [];
  const zips = [];
  for (const f of files.filter((x) => x.kind === 'zip')) {
    let job = null;
    let jobKnown = true;
    try {
      job = await deps.loadJob(f.jobId);
    } catch {
      jobKnown = false;
    }
    zips.push({ ...f, job, jobKnown });
  }
  zips.sort((a, b) => b.size - a.size);
  const tmp = files.filter((x) => x.kind === 'tmp');
  return {
    root,
    estimate: await safe(() => deps.estimate(), null),
    zips,
    tmpCount: tmp.length,
    tmpBytes: tmp.reduce((s, f) => s + f.size, 0),
    localBytes: localStorageBytes(),
    downloadJobs: await safe(() => deps.countDownloadJobs(), 0),
    moveJobs: await safe(() => deps.countMoveJobs(), 0),
    scans: await safe(() => deps.countScans(), 0),
  };
}

// The export gives no signal for when the browser has finished saving, and deleting the
// copy mid-save cancels the save in Chromium (QA pass 1, #83). So a copy saved within the
// startup sweep's keep window is never deleted without a warning, and Delete all leaves it.
const recentlySaved = (z) => z.job?.exportedAt != null && Date.now() - z.job.exportedAt < STAGING_KEEP_AFTER_EXPORT_MS;

function zipState(z, active) {
  if (active) return 'Being written now';
  if (!z.jobKnown) return 'Download record could not be read';
  if (!z.job) return 'No download record (left over)';
  if (z.job.exportedAt) return 'Sent to Downloads';
  if (z.job.status === JOB_STATUS.DONE) return 'Finished, not saved yet';
  return 'Unfinished';
}

export function StorageUse({ deps, logCount, resumeCount }) {
  const [use, setUse] = useState(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmOne, setConfirmOne] = useState(null); // name of a recently saved copy awaiting its confirm
  const [failed, setFailed] = useState([]); // names the browser refused to delete

  async function refresh() {
    setUse(await loadUse(deps));
  }
  useEffect(() => {
    refresh();
  }, []);

  // A finished job has nothing left once its copy is gone (no resume, and "Save the ZIP
  // again" would save an empty file), so its record goes with it, as Discard does. An
  // unfinished job keeps its record: both ZIP engines rebuild a missing staging file.
  // Returns false when the browser refused (the file is open, for example by another tab); a
  // copy already gone counts as deleted (#86).
  async function removeCopy(z) {
    if (!(await deleteAppOpfsFile(use.root, z.name))) return false;
    if (z.job?.status === JOB_STATUS.DONE) await safe(() => deps.deleteJob(z.jobId), null);
    return true;
  }

  async function removeAndReport(list) {
    setBusy(true);
    const refused = [];
    for (const z of list) if (!(await removeCopy(z))) refused.push(z.name);
    setFailed(refused);
    await refresh();
    setBusy(false);
  }

  function deleteOne(z, confirmed = false) {
    if (recentlySaved(z) && !confirmed) {
      setConfirmOne(z.name);
      return;
    }
    setConfirmOne(null);
    removeAndReport([z]);
  }

  function deleteAll() {
    setConfirmAll(false);
    const active = deps.activeZipJobIds();
    removeAndReport(use.zips.filter((z) => !active.has(z.jobId) && !recentlySaved(z)));
  }

  async function clearScans() {
    await safe(() => deps.clearScans(), false);
    await refresh();
  }

  if (!use) return <p class="sv-muted-text">Reading browser storage…</p>;

  const active = deps.activeZipJobIds();
  const zipBytes = use.zips.reduce((s, z) => s + z.size, 0);
  const deletable = use.zips.filter((z) => !active.has(z.jobId) && !recentlySaved(z));
  const recentCount = use.zips.filter((z) => !active.has(z.jobId) && recentlySaved(z)).length;
  const est = use.estimate;

  return (
    <div>
      <p class="sv-store-loc">browser&apos;s own count · navigator.storage.estimate()</p>
      <p class="sv-muted-text">
        {est?.usage != null
          ? `The browser counts ${formatBytes(est.usage)} used by Bucketer${est.quota != null ? ` of ${formatBytes(est.quota)} allowed` : ''}.`
          : 'This browser does not report how much storage Bucketer uses.'}
      </p>

      <table class="sv-table sv-use">
        <thead>
          <tr>
            <th>What</th>
            <th>Where</th>
            <th>Size or count</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="sv-key">ZIP download copies</td>
            <td class="sv-val">browser file storage</td>
            <td class="sv-num">
              {use.zips.length} · {formatBytes(zipBytes)}
            </td>
          </tr>
          <tr>
            <td class="sv-key">Half-written download pieces</td>
            <td class="sv-val">browser file storage, removed after 30 minutes</td>
            <td class="sv-num">
              {use.tmpCount} · {formatBytes(use.tmpBytes)}
            </td>
          </tr>
          <tr>
            <td class="sv-key">Connections, saved buckets and settings</td>
            <td class="sv-val">localStorage</td>
            <td class="sv-num">about {formatBytes(use.localBytes)}</td>
          </tr>
          <tr>
            <td class="sv-key">Download job records</td>
            <td class="sv-val">IndexedDB</td>
            <td class="sv-num">{use.downloadJobs}</td>
          </tr>
          <tr>
            <td class="sv-key">Move job records</td>
            <td class="sv-val">IndexedDB</td>
            <td class="sv-num">{use.moveJobs}</td>
          </tr>
          <tr>
            <td class="sv-key">Upload history</td>
            <td class="sv-val">IndexedDB</td>
            <td class="sv-num">{logCount}</td>
          </tr>
          <tr>
            <td class="sv-key">Incomplete uploads</td>
            <td class="sv-val">IndexedDB</td>
            <td class="sv-num">{resumeCount}</td>
          </tr>
          <tr>
            <td class="sv-key">Saved duplicate scans</td>
            <td class="sv-val">IndexedDB</td>
            <td class="sv-num">
              {use.scans}{' '}
              {use.scans > 0 && (
                <button type="button" class="btn btn-ghost btn-sm" onClick={clearScans} data-testid="scans-clear">
                  Clear
                </button>
              )}
            </td>
          </tr>
        </tbody>
      </table>

      <p class="sv-sub-heading" style={{ marginTop: '.75rem' }}>
        ZIP download copies
      </p>
      <p class="sv-muted-text">
        Each ZIP download is built here first, then saved to your Downloads folder. A saved copy is removed by itself a
        day later; you can remove any of them now.
      </p>
      {use.zips.length === 0 ? (
        <p class="sv-empty-state">No ZIP copies are stored.</p>
      ) : (
        <table class="sv-table sv-use">
          <tbody>
            {use.zips.map((z) => {
              const isActive = active.has(z.jobId);
              return (
                <tr key={z.name} data-testid="zip-copy-row">
                  <td class="sv-key">
                    <span class="sv-file-name">
                      {z.job?.zipName || z.job?.label || z.job?.prefix || z.job?.bucket || z.name}
                    </span>
                    {z.job?.zipName && (z.job.label || z.job.prefix) && (
                      <>
                        <br />
                        <span class="sv-muted">{z.job.label || z.job.prefix}</span>
                      </>
                    )}
                    <br />
                    <span class="sv-key-name sv-file-name">{z.name}</span>
                  </td>
                  <td class="sv-val sv-zip-state">
                    {zipState(z, isActive)}
                    <br />
                    <span class="sv-muted">{new Date(z.lastModified).toLocaleString()}</span>
                  </td>
                  <td class="sv-num">{formatBytes(z.size)}</td>
                  <td>
                    {confirmOne === z.name ? (
                      <>
                        <span class="sv-confirm-warn">
                          Saved less than a day ago: your browser may still be saving this ZIP, and deleting it now
                          stops the save. Check your Downloads folder first.
                        </span>
                        <button type="button" class="btn btn-ghost btn-sm" onClick={() => setConfirmOne(null)}>
                          Cancel
                        </button>
                        <button
                          type="button"
                          class="btn btn-danger btn-sm"
                          data-testid="zip-copy-delete-confirm"
                          onClick={() => deleteOne(z, true)}
                        >
                          Delete anyway
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        class="btn btn-ghost btn-sm"
                        data-testid="zip-copy-delete"
                        disabled={busy || isActive}
                        title={isActive ? 'Cancel this download first' : undefined}
                        onClick={() => deleteOne(z)}
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {failed.length > 0 && (
        <p class="sv-confirm-warn" role="alert">
          {failed.length === 1 ? '1 ZIP copy' : `${failed.length} ZIP copies`} could not be deleted: the browser says{' '}
          {failed.length === 1 ? 'it is' : 'they are'} in use, perhaps by a download running in another tab. Try again
          once that download has finished or been cancelled.
        </p>
      )}
      <div class="sv-actions">
        {confirmAll ? (
          <>
            <span class="sv-confirm-warn">
              Deletes {deletable.length} ZIP {deletable.length === 1 ? 'copy' : 'copies'} (
              {formatBytes(deletable.reduce((s, z) => s + z.size, 0))}). Keeps your saved connections, settings and
              upload records, and anything already in your Downloads folder. Finished downloads leave the Confirmed
              complete list; an unfinished ZIP download starts again from the beginning.
              {recentCount > 0 &&
                ` ${recentCount} ${recentCount === 1 ? 'copy' : 'copies'} saved in the last day ${recentCount === 1 ? 'is' : 'are'} left, in case your browser is still saving ${recentCount === 1 ? 'it' : 'them'}; ${recentCount === 1 ? 'it goes' : 'they go'} by ${recentCount === 1 ? 'itself' : 'themselves'} a day after saving, or delete ${recentCount === 1 ? 'it' : 'them'} one by one.`}
            </span>
            <button type="button" class="btn btn-ghost btn-sm" onClick={() => setConfirmAll(false)}>
              Cancel
            </button>
            <button
              type="button"
              class="btn btn-danger btn-sm"
              data-testid="zip-delete-all-confirm"
              onClick={deleteAll}
            >
              Delete them
            </button>
          </>
        ) : (
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            data-testid="zip-delete-all"
            disabled={busy || deletable.length === 0}
            onClick={() => setConfirmAll(true)}
          >
            Delete all ZIP copies
          </button>
        )}
      </div>
    </div>
  );
}
