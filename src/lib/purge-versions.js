// Copyright (C) 2026 HidayahTech, LLC
// Async batch deletion of all hidden S3 versions under a prefix.
//
// WHY THIS FILE EXISTS: the "collect remaining pages, then batch-delete in 1000-item
// chunks" logic was 57 lines inside handlePurgeAllConfirm in HiddenVersions.jsx.
// That function had no dependency on Preact state — it only needed the S3 client and
// a description of what to purge. Extracting it here makes it:
//   (a) independently testable with a mock S3 client (see test/purge-versions.test.js)
//   (b) findable by name when the B2 or AWS pagination behaviour changes
//
// WHAT BELONGS HERE: full-exhaust pagination of the folder, from its first page, and
// batched DeleteObjectsCommand. Row collection from a ListObjectVersions response page.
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

// Permanently deletes every old version and delete marker under a prefix, in chunks of 1000 (the
// S3 DeleteObjects API maximum).
//
// It lists the whole prefix afresh and deletes only what that listing says is hidden. The rows
// the panel loaded earlier are never deleted from: after an Undelete, here or in another tab, a
// row still saying "old version" is the file's current content (BUG-090). `loaded` is only
// compared against: a key whose hidden versions differ from what the panel showed is left alone
// and reported. Keys on pages the panel had not loaded have nothing to differ from.
//
// Not atomic: S3 has no conditional delete by "is still hidden", so an Undelete made elsewhere
// between this listing and its delete is not caught.
//
// params: { bucket, prefix, loaded: { rows, isTruncated, nextKeyMarker } }
//
// Returns { total, errors, changedKeys }: how many versions it tried to delete, one S3 error object
// per version not deleted (empty = full success), and the keys left alone. A failed listing
// throws before anything is deleted; delete errors are accumulated so all batches run.
export async function purgeAllVersions(client, { bucket, prefix, loaded }) {
  const shown = new Map(); // key -> version ids the panel showed
  for (const r of loaded.rows) {
    if (!shown.has(r.key)) shown.set(r.key, new Set());
    shown.get(r.key).add(r.versionId);
  }

  const hidden = new Map(); // key -> hidden rows, as they are now
  const changed = new Set();
  let km;
  let vim;
  let trunc;
  do {
    const resp = await client.send(
      new ListObjectVersionsCommand({
        Bucket: bucket,
        // On EVERY page: S3 does not carry the prefix over from the page before, so a request
        // without it lists the rest of the bucket, and this function deletes what it lists (BUG-088).
        Prefix: prefix || undefined,
        KeyMarker: km || undefined,
        VersionIdMarker: vim || undefined,
      }),
    );
    for (const r of collectHiddenVersions(resp)) {
      // Second guard: whatever a listing returned, never delete outside the folder (BUG-088).
      if (!r.key.startsWith(prefix || '')) continue;
      if (!hidden.has(r.key)) hidden.set(r.key, []);
      hidden.get(r.key).push(r);
    }
    // A version the panel showed as old is the current one now: the file was brought back.
    for (const v of resp.Versions || []) {
      if (v.IsLatest && shown.get(v.Key)?.has(v.VersionId)) changed.add(v.Key);
    }
    trunc = !!resp.IsTruncated;
    km = resp.NextKeyMarker || null;
    vim = resp.NextVersionIdMarker || null;
  } while (trunc);

  const all = [];
  for (const [key, rows] of hidden) {
    const before = shown.get(key) ?? new Set();
    const now = new Set(rows.map((r) => r.versionId));
    const fullyShown = !loaded.isTruncated || keyBefore(key, loaded.nextKeyMarker || '');
    const differs =
      [...before].some((id) => !now.has(id)) || (fullyShown && rows.some((r) => !before.has(r.versionId)));
    if (differs || changed.has(key)) changed.add(key);
    else all.push(...rows);
  }

  // Continue through every batch even if some fail, so the user sees an aggregate count rather
  // than losing remaining batches silently.
  const allErrors = [];
  for (let i = 0; i < all.length; i += 1000) {
    const batch = all.slice(i, i + 1000);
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

  return { total: all.length, errors: allErrors, changedKeys: [...changed].sort() };
}
