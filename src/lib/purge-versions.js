// Copyright (C) 2026 HidayahTech, LLC
// Async batch deletion of all hidden S3 versions under a prefix.
//
// WHY THIS FILE EXISTS: the first version of this logic was 57 lines inside handlePurgeAllConfirm in HiddenVersions.jsx.
// That function had no dependency on Preact state — it only needed the S3 client and
// a description of what to purge. Extracting it here makes it:
//   (a) independently testable with a mock S3 client (see test/purge-versions.test.js)
//   (b) findable by name when the B2 or AWS pagination behaviour changes
//
// WHAT BELONGS HERE: listing the folder page by page, from its first page, and the batched
// DeleteObjectsCommand after each page. Row collection from a ListObjectVersions response page.
//
// WHAT DOES NOT BELONG HERE: Preact state management, UI rendering, single-row
// delete operations (those stay in HiddenVersions.jsx), or error display.

import { ListObjectVersionsCommand, DeleteObjectsCommand } from '@aws-sdk/client-s3';

// Extracts only old versions (IsLatest=false) and all delete markers from a
// ListObjectVersions response page. Latest versions are shown by the main listing
// and are deliberately excluded here to avoid confusion with "normal" files.
export function collectHiddenVersions(resp) {
  const hidden = [];
  for (const v of resp.Versions || []) {
    if (!v.IsLatest)
      hidden.push({ key: v.Key, versionId: v.VersionId, type: 'old-version', size: v.Size, date: v.LastModified });
  }
  for (const dm of resp.DeleteMarkers || []) {
    hidden.push({
      key: dm.Key,
      versionId: dm.VersionId,
      type: 'delete-marker',
      isLatest: dm.IsLatest,
      size: null,
      date: dm.LastModified,
    });
  }
  return hidden;
}

// S3 lists keys in UTF-8 byte order, which is code point order; `<` on JS strings is not, for
// characters above U+FFFF.
function keyBefore(a, b) {
  const x = [...a];
  const y = [...b];
  for (let i = 0; i < x.length && i < y.length; i++) {
    if (x[i] !== y[i]) return x[i].codePointAt(0) < y[i].codePointAt(0);
  }
  return x.length < y.length;
}

// Permanently deletes every old version and delete marker under a prefix.
//
// It lists the prefix afresh, a page at a time, and deletes what is hidden on a page before it asks
// for the next. S3 has no conditional delete by "is still hidden", so a file brought back between a
// listing and its delete is lost; listing everything first made that gap as long as the listing
// (BUG-092). It is now about one request.
//
// The rows the panel loaded earlier are never deleted from: after an Undelete, here or in another
// tab, a row still saying "old version" is the file's current content (BUG-090). `loaded` is only
// compared against: a key whose hidden versions differ from what the panel showed is left alone
// and reported. Keys on pages the panel had not loaded have nothing to differ from.
//
// A page can end in the middle of a file. Its last file is therefore left for the next page, which
// starts right after the file before it, so every file is judged and deleted whole. Only a file
// with more versions than a page holds is collected over several pages first.
//
// params: { bucket, prefix, loaded: { rows, isTruncated, nextKeyMarker } }
//
// Returns { total, errors, changedKeys, listError }: how many versions it tried to delete, one S3
// error object per version not deleted, the keys left alone, and the error that stopped the
// listing partway, or null. A first listing that fails throws: nothing was deleted. Delete errors
// are accumulated so all pages run.
export async function purgeAllVersions(client, { bucket, prefix, loaded }) {
  const shown = new Map(); // key -> version ids the panel showed
  for (const r of loaded.rows) {
    if (!shown.has(r.key)) shown.set(r.key, new Set());
    shown.get(r.key).add(r.versionId);
  }

  const changed = new Set();
  const allErrors = [];
  let total = 0;

  async function purgeFiles(files) {
    const doomed = [];
    for (const [key, { rows, current }] of files) {
      const before = shown.get(key) ?? new Set();
      const now = new Set(rows.map((r) => r.versionId));
      const fullyShown = !loaded.isTruncated || keyBefore(key, loaded.nextKeyMarker || '');
      // before.has(current): a version the panel showed as old is the current one, the file was
      // brought back.
      const differs =
        before.has(current) ||
        (rows.length > 0 &&
          ([...before].some((id) => !now.has(id)) || (fullyShown && rows.some((r) => !before.has(r.versionId)))));
      if (differs) changed.add(key);
      else doomed.push(...rows);
    }
    total += doomed.length;
    // 1000 is the S3 DeleteObjects maximum. Continue through every batch even if some fail, so the
    // user sees an aggregate count rather than losing remaining batches silently.
    for (let i = 0; i < doomed.length; i += 1000) {
      const batch = doomed.slice(i, i + 1000);
      try {
        const resp = await client.send(
          new DeleteObjectsCommand({
            Bucket: bucket,
            Delete: { Objects: batch.map((r) => ({ Key: r.key, VersionId: r.versionId })), Quiet: true },
          }),
        );
        if (resp.Errors) allErrors.push(...resp.Errors);
      } catch (batchErr) {
        // The whole batch failed: every version in it is still there.
        const Message = batchErr.message || String(batchErr);
        allErrors.push(...batch.map((r) => ({ Key: r.key, VersionId: r.versionId, Message })));
      }
    }
  }

  let files = new Map(); // key -> { rows: its hidden versions, current: its current version's id }
  let km;
  let vim;
  let listError = null;
  for (let first = true; ; first = false) {
    let resp;
    try {
      resp = await client.send(
        new ListObjectVersionsCommand({
          Bucket: bucket,
          // On EVERY page: S3 does not carry the prefix over from the page before, so a request
          // without it lists the rest of the bucket, and this function deletes what it lists (BUG-088).
          Prefix: prefix || undefined,
          KeyMarker: km || undefined,
          VersionIdMarker: vim || undefined,
        }),
      );
    } catch (err) {
      if (first) throw err;
      listError = err;
      break;
    }
    const fileOf = (key) => {
      if (!files.has(key)) files.set(key, { rows: [], current: null });
      return files.get(key);
    };
    // Second guard: whatever a listing returned, never delete outside the folder (BUG-088).
    const inFolder = (key) => key.startsWith(prefix || '');
    for (const v of resp.Versions || []) if (v.IsLatest && inFolder(v.Key)) fileOf(v.Key).current = v.VersionId;
    for (const r of collectHiddenVersions(resp)) if (inFolder(r.key)) fileOf(r.key).rows.push(r);

    if (!resp.IsTruncated) {
      await purgeFiles(files);
      break;
    }
    const later = (a, b) => (a === null || keyBefore(a, b) ? b : a);
    const last = [...files.keys()].reduce(later, null);
    const lastWhole = [...files.keys()].filter((k) => k !== last).reduce(later, null);
    if (lastWhole === null) {
      // One file fills the page. Nothing of it is deleted yet, so the markers still exist.
      km = resp.NextKeyMarker;
      vim = resp.NextVersionIdMarker;
      continue;
    }
    files.delete(last);
    await purgeFiles(files);
    files = new Map();
    km = lastWhole;
    vim = undefined;
  }

  return { total, errors: allErrors, changedKeys: [...changed].sort(), listError };
}
