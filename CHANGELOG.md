# Changelog

All notable changes to Bucketer are documented here.
Versioning follows [Semantic Versioning](https://semver.org/).

Heading format: `## [version] — date — Title`

---

## [1.70.6] — 2026-12-27 — Saving a bucket after switching, moving a very large file, and the setup guide's commands

**Saving a bucket after switching to it from the menu.** If you connected to one bucket, switched to another with the form in the menu, and then saved it under a name ("Update this bucket…"), the second bucket's saved entry was changed to point at the first bucket. If you had opened a folder of the second bucket shortly before, the page kept showing its files while Bucketer was connected to the first one again, so deleting a file deleted the first bucket's file of that name. The save now uses the bucket you are connected to, and stays on it (BUG-093).

**Moving a file larger than 5 GiB that was replaced in the meantime.** If such a file was replaced by a larger one between when the list showed it and when the move ran, Bucketer copied only as much as the list said and then deleted the whole original. It now copies the file at the size it has when the move starts (BUG-094). A move that was interrupted and resumed after the file was replaced is still affected, and is tracked on its own.

**The setup guide's commands.** A bucket name or storage address taken from a link was put into the guide's commands without quotes, so a crafted link could add a command of its own to what you copy into a terminal. Every such value is now quoted, and one with characters no bucket name or storage address uses is not shown at all: the guide shows its placeholder instead, so the commands are safe to paste into PowerShell too (BUG-095).

## [1.70.5] — 2026-12-25 — A file brought back while "Purge all" is running is no longer deleted with the rest

If someone brought a deleted file back, from another tab, app or computer, while "Purge all" was running in the same folder, that file could still be deleted for good. "Purge all" first listed the whole folder and only then deleted, so it went by a list that could be seconds old, or more than a minute old in a folder with a hundred thousand versions. Every earlier release did this.

It now deletes each page of versions (1,000 on most providers) as soon as it has listed it, so the time in which a file could be caught is about as long as one request, however large the folder is. It can't be closed completely: storage providers have no "delete only if this is still an old version". So it is still best not to bring files back in a folder while it is being purged. A single file with more versions than one page holds is listed whole first, and takes longer (BUG-092).

If the connection drops partway, "Purge all" now says that it stopped before the end, and the panel lists what is left. What it had deleted up to then is gone, as you asked.

## [1.70.4] — 2026-12-25 — "Purge all" never deletes a file you have just brought back

**Use this version instead of 1.70.3.** If you brought a deleted file back with Undelete in the Hidden versions panel and then pressed "Purge all", the file you had just saved was deleted for good. The panel still listed its content as an old version, although it was the current one again, and "Purge all" went by that list. The same happened when the file was brought back in another tab after the panel had loaded. Every release up to 1.70.3 did this, and the 1.70.3 confirmation suggested doing it in just that order.

"Purge all" now lists the folder again at the moment you confirm, and deletes only what is an old version or a deleted file at that moment. A file that changed after the panel was loaded is left alone, and the panel names it. After an Undelete the panel also loads its list again, so it no longer offers to delete the file you brought back. This cannot restore a file already lost this way (BUG-090).

Also in "Purge all": when the connection drops, the message now says how many versions could not be deleted (up to 1,000 were counted as one) and the list shows what is really left; and pressing Escape or clicking beside the confirmation no longer hides a purge that is still running. The confirmation is also plainer about what goes: the earlier copies kept when files were changed, and every file that was deleted.

## [1.70.3] — 2026-12-25 — "Purge all" in a folder no longer deletes old versions elsewhere in the bucket

**Please update before using "Purge all" again.** In the Hidden versions panel, "Purge all" used inside a folder could permanently delete old versions and deleted files outside that folder. It happened when the folder, with everything under it, held more than one page of versions (1,000 on most providers, current files included) and you had not first loaded them all. Bucketer asked for the first page of that folder, but asked for the following pages without naming the folder, so it was given, and deleted, the old versions of everything that comes after that folder in the bucket's alphabetical order. Files you could still see kept their current version. A file you had deleted, but could still have brought back, was removed for good. Every release from v1.16.0 (8 June 2026) to v1.70.2 did this.

Every page now names the folder, and as a second check Bucketer leaves alone anything outside the folder, whatever the storage provider answers. This update cannot bring back what was already deleted: if you used "Purge all" inside a large folder, check the rest of that bucket against any other copy you have. Not affected: buckets without old versions, Cloudflare R2, "Purge all" at the top of the bucket (where the whole bucket is what you asked for), and keys limited to that folder, which the provider refuses to let list anything else (BUG-088).

**The "Purge all" confirmation said the opposite of what happens to deleted files.** It said purging "will undelete" them and that they would reappear in the listing. In fact "Purge all" deletes them for good, together with every old version, in any folder and at the top of the bucket. The confirmation now names the bucket and the folder, says that old versions and deleted files are permanently deleted and that this can't be undone, and points to a file's own Undelete button for bringing it back (BUG-089).

## [1.70.2] — 2026-12-05 — Every Delete button in Storage & Privacy fits, and the text breaks between words

Three small fixes to the "Browser storage use" section of Storage & Privacy. On an ordinary laptop screen the list of ZIP copies was wider than the window, so each Delete button showed only as "De" until you scrolled sideways; it now fits, on a phone too, with the long internal file name wrapping instead. The table above it no longer breaks words in the middle ("r/emoved", "minu/tes"). And deleting a ZIP copy that was already gone (another tab or Bucketer's own clean-up removed it first) no longer says the copy is in use in another tab: it simply leaves the list. Separately, a part of Amazon's storage library moves to its newest release, which drops an XML reader with two published slow-down flaws; Bucketer in the browser never used that reader (it reads storage replies with the browser's own), so this clears the security check rather than changing what you get.

## [1.70.1] — 2026-12-04 — Deleting a ZIP copy never cuts off a save still in progress

Fixes to the new "Browser storage use" section, found in review before it reached the live site. A ZIP sent to your Downloads folder less than a day ago may still be saving, and in Chrome and Edge deleting its copy then stopped the save. Such a copy now asks first, saying so, and "Delete all ZIP copies" leaves it; it still goes by itself a day after saving. A copy the browser refuses to delete (for example because a download in another tab has it open) now says so instead of doing nothing. Each copy is listed by its ZIP file name, with its folder underneath; its state reads "Sent to Downloads", since Bucketer only knows it handed the file over; and the state no longer breaks in the middle of a word.

## [1.70.0] — 2026-12-04 — ZIP downloads no longer fill your disk, and Storage & Privacy shows what Bucketer stores

Every ZIP download is built in the browser's own storage first, then saved to your Downloads folder. The copy left in the browser was never removed unless you pressed Discard on that download, so each ZIP took up its full size twice, and the browser's settings did not always show it: on one computer six old copies held 349 GiB. Bucketer now removes a saved copy by itself a day after it was saved, and removes any copy whose download record is gone, each time it opens. Storage & Privacy has a new first section, "Browser storage use": how much the browser counts for Bucketer, what takes it (ZIP copies, half-written pieces, connections and settings, download and move records, upload history, saved duplicate scans), and every ZIP copy with its folder, size, date and whether it was saved. Each copy has a Delete button, and "Delete all ZIP copies" removes them all at once while keeping your saved connections, settings and upload records. Saved duplicate scans can be cleared there too (BUG-085).

## [1.69.0] — 2026-10-17 — What's new shows what changed, and the page is lighter

The "What's new" window now shows what each release changed. Since v1.45.0 every release here has been written as a paragraph, and the window only showed bullet lists, so for the last 51 releases it showed a version, a date and a title, with nothing underneath. It now shows the paragraphs too. It also lists only the 10 newest releases, and a "Full changelog on GitLab" link at the end opens the complete history. The whole history was about a seventh of the page Bucketer downloads; the page is now about 100 KB smaller (about 36 KB smaller as sent over the network).

## [1.68.2] — 2026-10-17 — A test that counted the upload log as files

No change to the app. The test that checks sorting by Name counted the rows of the file list, and it also picked up the rows of the upload log under Activity, which use the same table layout. On GitLab's phone-sized Safari-engine runs the log had filled in by the time the test looked, so it saw three extra blank rows and failed, although the files were in the right order. It now counts only file-list rows.

## [1.68.1] — 2026-10-17 — The connect screen has no save step

The connect screen lost its "Save current as a bucket…" button, which read "Update this bucket…" once you picked a bucket. Since v1.66.0 every bucket you connect to is remembered on this device without asking, so the button looked like a step you had to take before connecting, and "Update this bucket…" did not say what it would update. To give a bucket your own name, open the menu while connected and use the button under "Accounts & buckets", as before. Nothing about what is remembered has changed: storage address, bucket, key ID and folder, never the secret. This finishes the layout regroup picked in the 2026-10-16 design review.

## [1.68.0] — 2026-10-17 — One menu per row, a selection bar that stays, downloads in one click

The second half of the layout regroup picked in the 2026-10-16 design review ("layout A"). **One menu per row:** each file and folder row carried four to six unlabelled icon buttons, which wrapped onto two or three lines on tablets and phones. A row now has one Download button and a "⋯" menu that names every other action in words: Copy share link, Properties, Rename, Move to… and Delete… for a file; Download as ZIP, Rename, Move to… and Delete folder… for a folder. Near the bottom of the screen the menu opens upward, so Delete is never below the fold; on phones it opens as a sheet at the bottom of the screen, with a Cancel button. **The selection bar stays in view:** on wider screens, after you tick files and scroll down a long folder, Copy, Move and Delete for the selection stay at the top of the screen instead of scrolling away. When a filter hides some of what you ticked, the bar says how many ("· 2 not shown by the filter"). **Downloads in one click:** downloading one ticked file now just downloads it, and two or more ticked files totalling 64 MiB or less download at once as a single ZIP, with progress under Activity. Folders and bigger selections still open the download panel, which counts them first; so does any browser that cannot build a ZIP (Safari). **Delete says what it reaches:** the confirmation names the bucket, its storage address and the folder it is in, and its button says how many files ("Delete 3 files"). **The filter says what it searched:** it is labelled "Filter loaded items", its count reads, say, "12 of 1000 loaded · more available" when the folder has more than was loaded, and a filter with no match says it only looked at the loaded items. **Your buckets:** the sidebar now opens every account when you have eight buckets or fewer (it showed only the active one); a collapsed account says how many buckets it holds; "+ bucket" is now "Add bucket for this key", with a larger button; account names wrap instead of cutting off the end of the key; and the secret's note reads "Your secret is kept only until you close this tab. It is never saved." Next: the connect screen loses its "Save current as a bucket…" button, since every bucket you connect to is remembered (v1.68.1).

## [1.67.2] — 2026-10-17 — Release pages carry their release notes again

No change to the app. Every GitLab Release since v1.45.0 published with an empty description: the release script kept only lines starting with "- " from each changelog entry, and the entries had become paragraphs. Each Release now carries its whole changelog entry, as this list does. The v1.63.4 to v1.67.1 Releases were filled in by hand; older empty ones are unchanged (BUG-083).

## [1.67.1] — 2026-10-17 — Ticking a file on a phone no longer moves the list

On a phone, ticking the first file inserted the selection bar above the file list and pushed every row about 122 px down the page, so a quick second tap could tick a different file than the one you aimed at, just before a Delete or Move. On phones the selection bar now sits at the bottom of the screen and nothing moves when it appears. The list leaves room under its last row so nothing hides behind the bar, and a row you tab or scroll to stays above it (that last part needs Firefox 121 or newer; other current browsers have it). On wider screens the bar stays above the list (BUG-082).

## [1.67.0] — 2026-10-17 — The bucket is the page: one Upload button, one Activity line

The first half of the layout regroup picked in the 2026-10-16 design review ("layout A"). **The bucket is the title:** the page now opens with the bucket's name as its heading, followed by the folder you are in (`my-bucket / photos`), and a line under it names the provider, the end of your key ID, the storage address and the base folder. The bucket chip in the header (new in v1.66.0) is gone, so the name no longer shows twice. **Upload ▾:** the always-open "Destination folder" form and its Choose files / Choose folder buttons pushed the file list a third of the way down the page. One Upload button now leads the file toolbar, with "Upload files…" and "Upload a folder…", and dragging files anywhere onto the window still works. A single line under the toolbar says where uploads and drops will land, and "Change folder" still lets you type any path, including one that doesn't exist yet. **Activity:** uploads, moves, deletes and ZIP downloads used to stack as cards above the file list, which jumped down the page each time one finished. They now sit behind one Activity line that says what is running ("Uploading holiday.jpg · 40 %", "All done · 3 finished"), with a badge for work in progress and another for anything that needs attention. It is closed by default, so the list stays put, and it stays open on this device if you leave it open. Everything inside works as before. **Bucket tools ▾:** Find duplicates, Incomplete uploads and Hidden versions now live in one menu in the header, not as separate buttons. The toolbar reads Upload ▾ · New folder · Download · Refresh, with the filter on the right, or on a row of its own on phones. Next: menus on each row, a selection bar that stays in view, and clearer delete confirmations.

## [1.66.0] — 2026-10-16 — Bucketer remembers your buckets

The account redesign picked in the 2026-10-16 design review ("accounts A"). **Remembered without asking:** the first time a bucket answers, Bucketer saves it on this device: storage address, bucket, key ID and folder, never the secret. You no longer need to save a bucket to find it again (saving still lets you name it), and Sign out keeps the list (it still forgets the secret). **Your buckets:** the connect screen lists every saved bucket, most recently used first, with its storage address and when you last used it. Pick one and only the secret is left to type; the button names the bucket. "Forget all on this device" removes the whole list, and each bucket still has its own Forget, which now says that your files are not touched. Each account in the list opens and closes from the keyboard too, and screen readers hear whether it is open. **Fewer things to type:** the storage address offers the addresses you have used on this device, then every Amazon S3, Wasabi and DigitalOcean Spaces region; the bucket field offers the buckets you have used at that address. Typing (or letting your password manager fill) a key ID you have used before fills its storage address and the bucket you used last, without overwriting anything you typed. Base folder, provider and region now sit under "More options", marked ▸ when closed, which opens by itself when one of them is set. **Which bucket am I in?** The header now shows the bucket name and its storage address (the address hides on phones), and the browser tab is titled with the bucket. Not in this release: secret-free export/import of the list and pasting a bucket URL, per-bucket regions for Amazon S3 and Wasabi, and a check of how each browser's password manager behaves with the form.

## [1.65.0] — 2026-10-16 — A new look: one typeface, a deeper teal, real icons

The visual refresh picked in the 2026-10-16 design review ("look B"). **Typeface:** the interface now uses Hanken Grotesk, bundled inside the app (it adds about 46 KB to the download and needs no font server; licensed under the SIL Open Font License, whose notice ships inside the app). A host's Content-Security-Policy must allow `font-src data:`, as the README examples now show; without it the browser falls back to the system font and nothing else changes. **Colour and shape:** a deep teal primary for buttons, links and the selected state, with a lighter teal in dark mode; a dark ink-teal header; softer two-layer shadows and rounder corners; every text colour reads at 4.5:1 or better in light and dark, including the header buttons and the size column, now checked by the test suite. **Icons:** the emoji and Unicode symbols on buttons (📁 📄 ✎ ⎘ ↪ ✕ ☰ ☀ 🌙 and the rest) looked different on every system, and ✕ meant Delete, Cancel and Close in different places. They are now one set of line icons: a bin for Delete, ✕ only for Close and Cancel, and folder, document, image, video and archive tiles for file types. Icon-only buttons gained spoken names ("Save name", "Cancel rename", "Remove from list"). **Header:** the logo now shows on the dark header, with a "Bucketer" wordmark beside it. Nothing about how Bucketer works has changed; the layout regroup comes in a later release.

## [1.64.1] — 2026-10-16 — Release of the v1.64.0 design floor

No change to the app beyond v1.64.0, whose GitLab Release never published. One test file in the v1.64.0 commit was not formatted, so CI's format check failed and blocked the release job. The same thing happened to v1.62.2. This release carries the formatting fix, and the pre-push check now refuses to push unformatted code before it tags a version (BUG-080). Everything in v1.64.0 below ships here.

## [1.64.0] — 2026-10-16 — Readable, keyboard-usable and reachable on every screen

The design floor from the 2026-10-16 deep-dive, ahead of the redesign. **Readable:** the teal used for buttons, file and folder names, breadcrumbs and the active sort column was too pale to read comfortably (2.98:1 in light, 2.38:1 in dark; the accessibility minimum is 4.5:1). It is now a deeper teal in light mode and a lighter one in dark mode, both above 5:1, with dark-mode buttons in dark text. Success and warning text are darker too. Selected rows no longer turn into a bright band in dark mode, and checkboxes follow the theme. **Keyboard:** folders, file previews, breadcrumb crumbs, column sorting and saved buckets now work with Tab and Enter. Every dialog takes focus when it opens, keeps Tab inside, closes on Escape, and returns focus to whatever opened it. The closed sidebar no longer holds invisible Tab stops. **Phones and tablets:** after selecting files on a phone, the Copy and Delete buttons sat off the right edge of the screen and the page could freeze for seconds. The selection bar now wraps onto a second line. Long file names no longer push a row's buttons off-screen on phones in landscape and small tablets (641–1024 px). Buttons, checkboxes and breadcrumb crumbs are at least 44 × 44 px on phones and touch screens. **"+ bucket" from the sidebar:** while connected, it left the file list showing an error and the form showing the old bucket. It now opens the new-bucket form for that account, with the account's secret already filled in if this tab holds it.

## [1.63.5] — 2026-10-16 — Clear-all clears everything; every ZIP entry gets its own name

Two data-safety fixes from the 2026-10-16 reviews (GitLab #78, #79). **"Clear all app data" now clears downloaded bytes and object names:** it left ZIP staging files in the browser's private file storage (real object bytes, orphaned with no way to remove them) and a per-file cache whose keys contain bucket and object names (#78); both are now removed, and the confirmation dialog lists them. Other sites' and features' storage is untouched. **Every object gets its own entry in a downloaded ZIP:** keys that clean up to the same archive name — `a:b.txt` and `a?b.txt`, `trail.txt` and `trail.txt.`, two Unicode spellings of `café.txt`, `p/q` and `p//q` — became duplicate entries, so extractors silently kept one and dropped the rest (#79). A name already taken now gets a " (2)"-style suffix, compared case-insensitively because macOS and Windows extract `A.txt` and `a.txt` onto one file; a bucket holding case-only variants therefore gets a suffixed second name in its ZIPs. Resumed downloads assign the same names. Remaining limits: a second open Bucketer tab can still keep the job database from being deleted, and a completed ZIP download keeps its staging file until you clear app data.

## [1.63.4] — 2026-10-16 — Uploads, renames and moves never touch the wrong object

Six data-safety and security fixes from the 2026-10-16 reviews (GitLab #72–#77). **Uploads follow the bucket on screen:** after switching buckets (sidebar reconnect or a saved-bucket tab), a file dragged onto the browser was uploaded to the *previous* bucket while the queue said "Done" (#72); each upload now carries the connection it was started in, so new drops go to the current bucket and Retry/Resume/Cancel of an earlier item still target that item's own bucket. **Rename never overwrites:** renaming a file to a name that exists on a page of the listing not yet loaded replaced that file and deleted the original (#73); Bucketer now asks the bucket before renaming and refuses. **Moves never delete what they did not copy:** a move deletes its source only if the source is unchanged since the copy (#75), and resuming an interrupted move finishes an item whose destination already exists only when the move's own record proves it wrote that object (#74) — otherwise the item is reported and the source kept. Moves interrupted before this version resume conservatively: their already-copied items are reported rather than finished. **Sign out signs out:** it now forgets every secret used in the tab, so the next person on a shared machine who clicks your saved bucket is asked for the secret instead of being connected as you; deleting a saved bucket forgets its secret when no other saved bucket uses the key (#76). **Share-link pages show PDFs as a download only:** a crafted `#dl=` link could make the download page frame an attacker's page named `.pdf` and run a fake sign-in form inside Bucketer (#77). Remaining limits: the rename and move checks narrow, but do not atomically close, a race with another writer acting in the same instant; the move checks rely on providers reporting ETags.

## [1.63.3] — 2026-09-16 — E2E spec lane fixes for the prefix-access batch

No user-facing change; test infrastructure only. The prefix-access e2e cases now switch buckets through the sidebar on narrow viewports (the header tab strip is hidden below 640px), open a pinned Pixel 5 context through the harness's Firefox quirk, and let the failed state's hash-change listener attach before firing the event — the three reasons the first post-fix container run failed on mobile and Firefox lanes. `E2E_FILES` no longer makes the node layer exit 1 when it names browser-only specs (a misspelled spec still fails loudly). Post-fix container evidence at this state: both specs 22/22 on all nine lanes. The shipped bundle changes only in its version string.

## [1.63.2] — 2026-09-16 — Review follow-ups for the prefix-access batch

Four small tightenings from the security and UX reviews of v1.62.4–v1.63.1. On the failed-connect screen, changing the address bar's hash to a link naming a different endpoint now clears the secret from the form (it stayed filled, one click from signing to the new host). A base folder that arrived in a share link is never written into a saved connection by the recovery path — only a folder you typed is. Provider errors that are neither a folder restriction nor a wrong key (clock skew, expired or invalid session tokens, account state) no longer get the base-folder hint or a wrong "key is wrong" line; the provider's own message stands. The copy-link toast keeps its second line ("Includes your access key ID…") on its own line, the CORS-masked explanation no longer ends with a contradictory generic CORS tip, and the breadcrumb 🔗 button says in its tooltip when the session's key-ID choice applies. README wording corrected: a link carrying a base folder your key does not have fails to connect with the hint, not silently.

## [1.63.1] — 2026-09-16 — A pasted link never silently reconnects your key elsewhere

Security hardening (GitLab #70). If a tab still held a secret from an earlier session and a share link was loaded into it as a full navigation (pasting over the address bar, a duplicated tab, or the stale hash a bucket quick-switch leaves behind), Bucketer merged the link's endpoint, bucket and base folder over the stored connection and connected with no click — signing the stored key's requests to whatever host the link named. Now a link that *changes* the connection lands on the pre-filled form with the secret cleared, and the banner names what the link set ("Pre-filled from the link: endpoint, bucket, base folder team/ — …"), so a base folder arriving from a link is never silent. Reloading a tab whose link merely repeats the stored connection still reconnects as before.

## [1.63.0] — 2026-09-16 — Share a link to the folder you are in

You can now send someone a link that opens Bucketer inside a specific folder (GitLab #69). The header **Copy link** menu offers a labelled choice — **Open in Bucketer — this folder (…/acme/sub/)** first when you are inside a folder, then **Open in Bucketer — top of this bucket** (or *top of this connection* for a base-folder-limited key) — and **Include my access key ID** becomes a checkbox that applies to either link and is remembered for the session. A 🔗 button beside the breadcrumb copies the current folder's link in one click. Toasts say what travelled ("Link copied — opens at clients/acme/sub/"). The recipient still signs in with their own key; the secret is never included. These links are the same family as before with one extra `prefix` parameter: links copied at the root, or at a base folder, are byte-identical to what v1.62.x produced, and a link into a folder the recipient's key cannot reach lands them at their own base folder with a note, never in an error. The per-file link popover now says plainly what it hands out — "Share this file — anyone with the link can open it … treat it like a password" — so the two link kinds can no longer be confused. No per-row folder button: it would crowd mobile rows next to the per-file link, which means something else. README gains a "Sharing links" section, including that a folder name travels with its link (in the URL fragment: never sent to a server, but present in browser history and wherever the link is pasted).

## [1.62.7] — 2026-09-16 — Folder deep links are validated and normalized

Security hardening (GitLab #68). The navigation `prefix` in a link's hash was read raw at three places and only clamped to the base folder — never normalized or validated. A link written as `#prefix=clients/acme` (no trailing slash) listed every key that merely *starts with* `clients/acme` under a breadcrumb claiming a folder, and **New folder** under it composed a sibling key (`clients/acmeReports/`); `..` segments, backslashes and over-long values passed through. The navigation prefix now has one validated read applying the Base-folder rule (≤1024 chars, no backslash, no `..`), normalized to a folder, before the floor clamp; the `region` link param gets the same guard as the key ID. Existing well-formed links behave exactly as before.

## [1.62.6] — 2026-09-16 — A Base folder set on recovery is saved to the connection

A saved connection with an empty **Base folder** fails on a folder-limited key; you set the base folder on the failed screen and connect successfully; then a quick-switch tab click (or sidebar select) back to that connection failed again with the field blank (GitLab #67). The recovered floor lived only in the last-connected mirror, never in the saved record the switch re-reads. After the first successful listing at the floor, Bucketer now writes it into the selected saved connection — only when the record had no floor, never over one you set deliberately — and says so with a toast ("Base folder saved to <name>"). A plain reload had happened to work all along; the quick-switch path is what looped, and that is what the new test measures.

## [1.62.5] — 2026-09-16 — Diagnostics stop blaming CORS when a folder-limited key is just as likely

On the connect screen, when no **Base folder** is set and the provider's denial reaches the browser as an opaque "Failed to fetch", **Run diagnostics** used to return five green ticks and, in bold, "almost certainly missing or incorrect CORS configuration" — a confident wrong answer for a key that is merely limited to a folder (GitLab #66). Those probes cannot tell a CORS block from a denial sent without CORS headers, so the verdict now says exactly that, names both causes, and points at the free one first (try the base folder). Every other context keeps its existing verdict: a set base folder still gets the plain CORS verdict, and in-session errors keep the transient one. Test-infra: the e2e mock gains a `corsOnErrors:false` knob so the masked shape is exercised; it models the hypothesis that a provider omits CORS headers on error responses and does not establish that Backblaze B2 does — no e2e coverage of B2's real denial/CORS behaviour (harness cannot represent it).

## [1.62.4] — 2026-09-16 — Failed connect is seen, and says what to do

Fixes the "pressing Connect does nothing" experience with a key that is limited to a folder inside the bucket (a Backblaze B2 application key with a Name Prefix, or an AWS key with a prefix condition) and no **Base folder** set (GitLab #65). The explanation existed but rendered below the fold on every viewport with focus left on the page body, so the only visible change was the header pill turning to "Failed". Now the error scrolls into view and takes focus; it leads with the most likely cause in plain words, and carries a **Set base folder** button that jumps to the field. On the CORS-masked shape ("Failed to fetch") the same block names both possible causes and the curl escape hatch instead of burying the folder-restriction cause at the end of a CORS paragraph. A parsed 403 no longer tells you to check CORS; a bad key ID or secret (`SignatureDoesNotMatch` / `InvalidAccessKeyId`) is stated as such and never gets the base-folder hint; a floor that is set yet still denied gets its own wording; a failed quick-switch names the bucket it tried to open. Test-infra: `E2E_FILES` scopes the e2e runners to named specs for matched-pair runs. See `docs/superpowers/specs/2026-09-16-prefix-access-design.md`.

## [1.62.3] — 2026-09-15 — Defer browser e2e to CI in the pre-push hook

No user-facing change. The pre-push hook now runs only the fast **node** e2e layer (mock-S3 + protocol, no browser) locally; the **browser** e2e is deferred to CI, where the GitLab runner already runs the full 3×3 matrix (chromium/firefox/webkit × desktop/mobile, with retry). The host can only run chromium anyway (WebKit needs the container), so local browser e2e was partial coverage that duplicated CI while slowing every push. Trade-off: browser-only regressions (e.g. the BUG-035 multipart-completion class) are now caught by the CI browser lanes rather than pre-push — don't merge a red pipeline. Developer-workflow change only; the shipped bundle changes only in its version string.

## [1.62.2] — 2026-09-15 — E2E deadline robustness

No user-facing change. Routes the remaining hand-coded timing deadlines in the browser e2e specs through the existing per-lane `scaleTimeout()` factor (GitLab #62). Previously ~164 `waitFor({ timeout: N })` and `Date.now() + N` poll deadlines across 25 specs used raw literals, so the slow lanes (WebKit ×2, mobile ×1.5) blew them under shared-runner CPU load — a different spec each run — leaving the v1.60.1 CI retry to absorb it. Scaling every deadline by the lane factor gives those lanes proportional headroom so the specs are robust to a slow runner on their own; the one deliberate best-effort probe (an optional-field `waitFor(...).catch()`) is left short by design. Test-infra only — the shipped bundle changes only in its embedded version string. See `docs/superpowers/plans/e2e-robustness-execution-plan-2026-09-15.md`.

## [1.62.1] — 2026-09-15 — Complexity advisory

No user-facing change. Adds a non-blocking cyclomatic-complexity advisory — ③(c), the final rung of the code-cleanup ladder — reusing oxlint (no new dependency). A dedicated CI `complexity` job runs oxlint's `complexity` rule at warn-level (threshold 20, `.oxlintrc.complexity.json`) over `src/` and prints the functions above threshold as a refactor-candidate list. It's a **signal, never a gate**: warn-level exits 0, so the job is a green informational report (not a permanent yellow, since there are always findings until the largest components are refactored), and `allow_failure` guards against a future severity bump ever blocking a push. CI-only; a guard test keeps it advisory. No source changes. This completes the quality-gate ladder (dead-code → correctness-lint → audit + lint guardrails → formatter → complexity). See `docs/superpowers/plans/complexity-advisory-execution-plan-2026-09-15.md`.

## [1.62.0] — 2026-09-15 — Code formatter (Prettier)

No user-facing change. Adds [Prettier](https://prettier.io/) (exact-pinned) as the code formatter — ③(b) of the code-cleanup ladder — with config matched to the codebase's existing style (single quotes, 120-column width; other settings are Prettier defaults that already matched). A one-time whole-repo reformat of all first-party JS/JSX/mjs establishes a consistent style; a **blocking CI `format` job** (`prettier --check`) plus a warn-only pre-push step keep it that way, mirroring the lint/dead-code gates. The reformat commit is recorded in `.git-blame-ignore-revs` so `git blame` skips it. The shipped bundle is functionally identical — it differs only by one internal minified variable name (esbuild assigns short names sensitively to source structure), and the build stays deterministic and byte-reproducible. See `docs/superpowers/plans/formatter-execution-plan-2026-09-15.md`.

## [1.61.1] — 2026-09-14 — Dependency-audit advisory + lint guardrails

No user-facing change. Two small quality-pipeline additions (③a of the code-cleanup ladder), CI and config only. (1) A **non-blocking `npm audit` CI job** (`allow_failure`, production scope) surfaces known-CVE production dependencies as an ongoing security signal without ever blocking a push — a fresh transitive advisory is triaged, not force-fixed under push pressure (a guard test keeps it advisory). (2) Five genuine bug-catcher rules enabled in oxlint beyond the correctness category — `no-self-compare`, `no-template-curly-in-string`, `no-constant-binary-expression`, `no-unsafe-negation`, `no-unreachable-loop` — all with zero findings today, so they add forward protection with no churn. oxlint's full `suspicious` category was investigated and deliberately **not** adopted (103 findings, no real bugs — dominated by naming style, plus false positives on Web Worker `postMessage`).

## [1.61.0] — 2026-09-13 — Correctness-lint gate (oxlint)

No user-facing change. Adds a correctness-only linter to the quality pipeline — degree ② of the code-cleanup ladder after the v1.60.0 dead-code gate. [oxlint](https://oxc.rs/docs/guide/usage/linter) (exact-pinned) runs its **correctness** category over `src/` — real bug-catchers (unused/undeclared variables, unreachable code, invalid regex, and similar), deliberately **not** style, formatting, or complexity rules. It runs as a **blocking CI job** and a **warn-only pre-push step** (advisory during a bake-in period), mirroring the dead-code gate; the tool version is pinned exact and guarded against range-drift. The gate ships with an **empty baseline**: the first run surfaced 18 findings, all fixed (unused imports/params/vars removed, a ternary-statement clarified to `if/else`, two `new Array(n)` → `Array.from({length})`, an unnecessary array copy removed) rather than suppressed. Configuration is in `.oxlintrc.json`. See `docs/superpowers/plans/correctness-lint-execution-plan-2026-09-13.md`.

## [1.60.1] — 2026-09-13 — E2E flake hardening (CI retry + per-lane timeout scaling)

No user-facing change. Makes the cross-engine e2e matrix consistent under shared-runner CPU load, where the slow lanes (WebKit, mobile-device emulation) intermittently blew fixed deadlines that the fast lanes cleared — a different timing-sensitive spec each run (sort re-render, move picker, batch state), which reddened otherwise-passing pipelines. Two fixes: (1) the two browser-e2e CI jobs now `retry` once on flake-shaped failures, so a single flaked lane auto-heals instead of failing the pipeline (deterministic jobs — unit/structural/build, dead-code, node-integration — do **not** retry, so real regressions still fail hard); (2) a single per-lane timeout factor (`test/e2e/lane-timeout.mjs`: WebKit ×2, mobile ×1.5 → WebKit-mobile ×3, desktop ×1) scales every e2e deadline — Playwright's default timeout, the harness's wait helpers, and the poll deadlines in the specs — so slow lanes get proportionally more time. Test-infra and CI only; the shipped bundle is unchanged.

## [1.60.0] — 2026-09-13 — Dead-code / unused-code gate (knip)

No user-facing change. Adds a deterministic dead-code gate to the quality pipeline: [knip](https://knip.dev/) (exact-pinned) detects unused files, exports, imports, and dependencies, gated by a bidirectional-ratchet wrapper against a committed `deadcode-baseline.json` — new findings fail, and baseline entries whose code was fixed also fail, so the list can't rot. It runs as a **blocking CI job** and a **warn-only pre-push step** (advisory during a bake-in period). A separate report-only PurgeCSS check surfaces unused CSS selectors (never wired into the build, so byte-reproducibility is untouched). The baseline ships **empty**: the tooling's first run surfaced 6 unused JS exports (3 de-exported, 3 removed) and 4 unused CSS selectors, all cleaned rather than suppressed. Tool versions are pinned exact and guarded against range-drift. See `docs/superpowers/specs/2026-09-13-deadcode-tooling-design.md`.

## [1.59.4] — 2026-09-13 — Internal: remove dead profile CSS

No user-facing change. Removed CSS rules left orphaned when the flat profile-save/delete UI was replaced by the accounts→buckets tree (`.profile-active-name`, `.profile-save-*`, `.profile-delete-*`) — no component references them.

## [1.59.3] — 2026-09-13 — Fix: renaming a file with a non-Latin-1 character in its name

Renaming a file whose name contains a character outside Latin-1 — for example the full-width bar `｜` that some tools substitute for `|` — no longer fails silently. Before this, such a rename threw before any request was sent and left the file untouched. The rename copy now encodes the source key the same way moves already do (BUG-062, the same class as the earlier move fix BUG-060). Folder renames were never affected.

## [1.59.2] — 2026-09-05 — Internal: extract rename handling into a hook

No user-facing change. The file/folder rename cluster moved out of the large Browser component into a dedicated `useRename` hook (matching the `usePreview`/`useNewFolder` pattern), with the now-unused imports removed and a component characterization test added for file rename (previously covered only by e2e). Completes the Browser decomposition groundwork.

## [1.59.1] — 2026-09-04 — Internal: extract new-folder handling into a hook

No user-facing change. The new-folder creation flow moved out of the large Browser component into a dedicated `useNewFolder` hook (following the existing `usePreview` pattern), shrinking the component and adding component-test coverage for folder creation. Groundwork for further Browser decomposition.

## [1.59.0] — 2026-09-04 — Header tabs for recently-used buckets

The app header now shows a strip of the buckets you've used recently, most-recent first, with the current one highlighted. Click one to switch straight to it — instant when that account's secret is already held this session. It's a fast shortcut over the accounts tree in the sidebar, which remains the full list. On phones the strip is hidden in favor of the sidebar (which already lists every bucket).

## [1.58.0] — 2026-09-04 — Quick-switch between buckets and accounts

While connected, the sidebar now carries your full accounts-and-buckets tree, so you can switch to another saved bucket **without returning to the connect screen**. Switching to a bucket on an account you've already used this session is instant — the secret you entered is held in memory for the tab's lifetime (never written to disk), so you aren't asked for it again. Switching to a new account still asks for its secret, once.

Transfers keep running when you switch. Each queued operation is now labeled with the bucket it belongs to, and a move or download started under one connection finishes safely in the background against **that** connection even while you browse another — its results are attributed to the right bucket, never the one you happen to be looking at.

The "Disconnect" button is now **"Sign out"** (leaving the app), distinct from switching buckets.

## [1.57.1] — 2026-09-04 — Fix: re-adding a bucket to an account no longer duplicates it

Saving a bucket that is already saved under the same account — for example after using "+ bucket" and typing a bucket name you already have — now updates the existing entry in place instead of creating a duplicate row.

## [1.57.0] — 2026-09-04 — Add a bucket to an account without retyping

Each account in the accounts list now has a **"+ bucket"** button. Click it and the connection form is pre-filled with that account's endpoint, key, provider, and region — you type only the new bucket name (and your secret) to add another bucket under the same account, instead of re-entering everything. The new bucket appears grouped under its account.

## [1.56.1] — 2026-09-04 — Fix: a download job no longer surfaces under a different account with the same bucket name

Download jobs are now matched to their **full origin** — bucket *and* provider *and* endpoint — not the bucket name alone. Before this, a saved download created for one account's bucket could appear, and be resumed or verified, while you were connected to a *different* account that happened to have a bucket with the same name (e.g. two accounts each with a `backups` bucket). Move jobs already guarded against this; download jobs now do too (BUG-061). Downloads created before this fix keep working — they fall back to a bucket-and-provider match.

## [1.56.0] — 2026-09-04 — Group saved buckets by account

Saved connections now appear as an **account → buckets tree** instead of a flat list. Buckets that share one set of credentials — the same endpoint and access key — are grouped under a single account header (provider name plus a masked key tail), collapsed except for the account you're currently using. This makes it obvious which buckets belong together and stops one account with several buckets from reading as several unrelated entries.

Selecting a bucket, deleting one, and saving the current form all work exactly as before — only the presentation changed. Vocabulary is standardized on **account** and **bucket**: the storage inspector's "Saved Profiles" section is now "Saved buckets".

First slice of the multi-bucket & account-management redesign (`docs/superpowers/specs/2026-09-04-multi-bucket-account-management-design.md`). Quick-switch tabs, background transfers across switches, and the in-session multi-account secret model land in later slices; no data migration is required for this one — the grouping is a pure projection over connections that already carry their account id.

## [1.55.0] — 2026-08-17 — Resume a failed move without refreshing

When a move stops partway — because of errors (a storage cap, a permission block) or a
cancel — it now turns into a **Paused** item offering **Resume** and **Discard** right there
in the queue, instead of a finished row you had to refresh past to get the Resume option. It
is the same paused state a reconnect would show, surfaced immediately; if it stopped on
errors you can still expand the row to read them. Resume re-checks the destination (finishing
whatever already copied and retrying the rest); Discard forgets the move. A move whose only
"errors" were skipped duplicates now correctly counts as finished rather than lingering as
resumable.

## [1.54.0] — 2026-08-16 — Clean up incomplete uploads

A new **Incomplete uploads** button (next to Find duplicates) finds unfinished multipart
uploads still sitting in your bucket and using storage — the leftovers of a move or upload
that was interrupted before Bucketer could track it, including ones from older versions or
other tools. Each is listed with when it started; **Discard** aborts it and reclaims the
storage, one at a time or all at once. Uploads Bucketer can actually resume still appear in
the operations queue as before — this panel is for the orphans it cannot. A note reminds you
that some may belong to another tool, so discarding one that is still uploading elsewhere
would interrupt it.

## [1.53.0] — 2026-08-16 — Resume an interrupted move

A move that gets interrupted — you close the tab, reload, or lose your connection partway
through — is no longer lost. When you reconnect, it reappears in the operations queue as a
paused item with **Resume** and **Discard**. Resume picks up where it left off: files already
moved are skipped (Bucketer re-checks the destination), and a large file that was mid-copy
continues from the parts already uploaded rather than starting over. Discard cleans up — it
aborts any half-finished upload to reclaim its storage and forgets the move. Nothing is ever
lost either way: a source file is only removed once its copy is confirmed. Only a bucket you
reconnect to with the same key sees its own interrupted moves.

## [1.52.0] — 2026-08-16 — Moves show a real progress bar

A move or copy in the operations queue now shows a progress bar, transfer speed, and ETA —
the same way a ZIP download does — instead of only a file count. The bar tracks bytes: for a
large file copied in parts, it advances as each part finishes on the server, so a single big
file no longer sits at "0 of 1" for the whole transfer. Small files and batches advance as
each object completes. Deletes are unchanged (there are no bytes to report). The progress is
the real server-side copy, reported at the granularity we actually have — per part for large
files, per object for the rest.

## [1.51.1] — 2026-08-16 — Move files whose names have unusual characters

Moving or renaming an object whose name contains a character outside the Latin-1 range —
for example the full-width vertical bar "｜" that yt-dlp substitutes for "|", or CJK
characters in names from other sources — now works. Before, the move failed instantly with
a "Headers constructor" error and the object stayed put, because the copy request built its
source header from the raw key and the browser rejects header values with such characters.
The source key is now correctly encoded, so any object name moves cleanly. Nothing was ever
lost: these copies failed before sending, so the affected files simply hadn't moved.

## [1.51.0] — 2026-08-16 — Far fewer requests when moving very large files

Moving or renaming a very large object no longer floods the provider with requests. A move
is a server-side copy plus a delete, and for objects above 5 GiB that copy is done in parts.
Previously every large copy was split into the smallest allowed parts, so a 250 GB, 600 GB,
or 1 TB file was pinned at the maximum of 10,000 copy requests regardless of its size. Copy
parts are handled entirely on the storage server — they never travel through your browser —
so there is no memory cost to using large parts. Bucketer now uses 1 GiB parts by default,
which turns that same 1 TB move from 10,000 requests into about 1,024, and a 250 GB move
into about 250. The part size is capped at 4 GB so it stays within every supported provider's
limit (AWS, Backblaze B2, Cloudflare R2, Wasabi, DigitalOcean Spaces, MinIO).

Large copies are also more resilient: a part copy that hits a transient network blip is now
retried instead of failing the whole move (BUG-059). Since a large part holds its connection
open longer, it is more exposed to a momentary drop — the copy path now recovers from those
the same way uploads already did, rather than only retrying server throttling.

## [1.50.0] — 2026-08-13 — Keys that only reach one folder now work

Access keys restricted to a folder inside a bucket — a Backblaze B2 application key created
with a Name Prefix, or an AWS policy limited to a prefix — can now connect and work. A new
optional **Base folder** field on the connect form tells Bucketer where your key's access
starts: browsing begins there, and the breadcrumb, move picker, duplicate scan, and upload
destination all treat it as the top — nothing ever asks the server for folders the key
cannot see. Share links carry the base folder, so a recipient lands in the right place, and
a link pointing outside it lands safely at the base folder with a note saying so. If you
connect a restricted key without setting the field, the error now explains what happened
and names the field to set. The B2 setup guide covers it too. Connections without a base
folder behave exactly as before.

Also fixed along the way (BUG-058): opening a link with a folder in its URL and then
connecting had silently ignored the folder and started at the bucket root; the folder in
the link is honored again.

## [1.49.1] — 2026-08-05 — Lower Firefox memory for large ZIPs

Downloading a ZIP of many medium-to-large files now uses less memory on Firefox. The
background worker that assembles the archive now hands each file's buffer back to the main
thread the moment it has been written, working around a known Firefox limitation where a
continuously busy worker holds onto that memory until it stops. Measured about 19% lower peak
memory growth per file on Firefox; no change to how archives are built, to speed, or to
anything you see. This narrows — but does not eliminate — Firefox's higher memory use on very
large archives, which remains a known limitation.

## [1.49.0] — 2026-08-04 — In-place ZIP assembly

ZIP downloads now assemble faster on Chromium and Firefox. Because a store-only archive's
layout is known before anything is downloaded, each file is now written straight into its
final place in the archive by a background worker as it arrives, instead of being staged and
copied a second time. Measured about twice as fast on archives of medium-sized files, using
less temporary disk. Everything you see is unchanged — the same single save dialog, progress,
and resume — and browsers without the required worker storage APIs (Safari) automatically use
the previous method. This is a speed improvement, not a memory one: on Firefox, an archive of
very many medium-to-large files can still use significant memory (and this path uses somewhat
more of it than the previous one), so that limitation is unchanged.

## [1.48.0] — 2026-08-04 — Download in parallel

ZIP downloads now fetch several files at once instead of one at a time, so a folder of many small files finishes much faster. Small files buffer in memory, medium files in the browser's private storage, and large files stream one at a time; the archive is assembled the same way, and resume, progress, and the single save dialog are unchanged. The expanded progress detail now shows the files downloading right now, not just one. On Firefox, an archive of very many medium-to-large files can use significant memory.

## [1.47.0] — 2026-08-04 — Watch the ZIP fill

A running ZIP download now shows real progress — bytes done and total, transfer speed, and time remaining, with a progress bar — instead of just "Zipping…". Expand it to see the file downloading right now, the files already added, any that failed with the reason, and how many remain. It matches how uploads report progress. The per-file browser download is unchanged.

## [1.46.0] — 2026-08-03 — One ZIP, one dialog

Download as one ZIP bundles the folder or selection you chose into a single file with its folder structure intact, so the browser asks once instead of once per file. ZIP jobs stream through the browser's private storage, show real byte progress, stop and resume across sessions, and pause to ask for more storage only when a job needs it — never as a blanket prompt. Where a browser cannot stage one (Safari), the per-file download is offered instead. Firefox and Chromium; the existing per-file delivery is unchanged.

## [1.45.0] — 2026-08-02 — Download where the files are

Download moved out of the sidebar: a toolbar button downloads the folder you are viewing, every folder row can be downloaded without opening it, and ticking files and folders offers Download N in the selection bar. A selection becomes one resumable job through the same pipeline as folder downloads. The transfer-tool option now lives inside the download panel and only for folder scopes.

## [1.44.3] — 2026-08-02 — An unfinished credential vault is switched off until its redesign

- Recent internal builds quietly carried an in-progress "remember this key" credential vault (an encrypted, passphrase-protected store) whose setup flow had failed its design review — most seriously, a single typo when choosing the passphrase could lock you out of the entire app, with no way back in short of wiping all saved data. It was never announced in this changelog. Every way to reach it — the post-connect save offer, the unlock screen, and automatic reconnect from a remembered secret — is now switched off behind a single flag (`VAULT_ENABLED`) until the redesigned flow ships. Tests pin the gated behavior, and the original vault tests re-arm automatically when the flag flips back. Nothing else changed: connecting, saved connections, and profiles work exactly as before.

## [1.44.2] — 2026-08-02 — The refresh test stops racing the app's startup

- Fixed the remaining intermittently-failing browser test (issue #55): the "sub-folder appears without a refresh" spec could drop its file in the instant between the app rendering and its drop handler being wired up, and a drop in that gap silently does nothing — no upload, no new folder, red test. Seen only on the slower WebKit lanes. The spec now waits for a pre-seeded file's row to render, which proves the app is fully ready before dropping. Nothing in the app changed.

## [1.44.1] — 2026-08-01 — Three browser tests stop racing slow machines

- Fixed the three intermittently-failing browser tests that kept turning CI red on slow shared runners (issue #55): the profile-region test now waits for the saved profile's form pre-fill to settle before typing over it, the sort-order test polls for the re-rendered rows instead of reading them mid-update, and the refresh test anchors on a pre-existing file so the initial listing provably landed before the out-of-band change. Nothing in the app changed.

## [1.44.0] — 2026-08-01 — Know which files can't be downloaded, and which ones actually arrived

- Files kept in Amazon's Glacier or Deep Archive storage can't be downloaded until you restore them, so a folder download now sets them aside and says so — how many, and how large — instead of queueing downloads that silently fail. The offer button counts and sizes only what will actually be sent. Glacier Instant Retrieval files download normally.
- After a folder download, Bucketer can check your downloads folder (Chrome and Edge) and tell you what actually arrived. Each file is matched by name and size, so a half-finished download is reported as wrong-size rather than counted as complete. Files it finds missing are marked failed and go back in the to-send pile — resume, and only those are sent again. You can check as many times as you like.
- A file the browser quietly renamed to "name (1).ext" is only reported as "probably arrived" when its size matches too; your own unrelated files with that naming pattern no longer hide a genuinely missing download.
- Every download job you've run now stays visible until you discard it — resumable if work remains, checkable once sent, and always discardable, on every browser. Previously a finished job vanished (or worse, lingered invisibly), and there are tests that fail if any job state can ever become unreachable again.

## [1.43.2] — 2026-08-01 — Folder downloads now actually download, everywhere

- Fixed two serious problems in the folder download shipped in v1.43.0. First: against a plain-http storage endpoint (a MinIO box on your LAN, for example), the page's own security policy silently blocked every download — the app said "Sent N of N" while nothing arrived at all. Second: on any real network, files whose response took longer than a quarter-second could be silently cancelled by the next file being issued; a 40-file test at realistic latency delivered exactly half. Both are fixed and both now have tests that fail if they come back. (BUG-052, BUG-053)
- Every file is now checked with a one-byte read just before it is handed to your browser. A file that can't be read — deleted, archived, or forbidden — is marked failed with the reason, instead of being "sent" into a download that could never succeed. One unreadable file no longer stops the whole job; only a run of consecutive refusals (which means your credentials, not a file) does.
- The test suite can now see downloads happen: it counts real browser download events and the requests arriving at the server, over both https and http, including a slow-network scenario. "The page didn't break" is no longer accepted as proof that downloads work.

## [1.43.1] — 2026-08-01 — A stable footing for the browser test matrix

- The containerized browser tests move to a newer base image (Playwright noble instead of jammy). The old image's C library has a startup race that crashed Chromium in roughly two full test runs out of three, each crash taking a random test with it while the summary still read "fail 0". Sixteen consecutive clean runs since the switch. Nothing in the app itself changed; this release exists so the test environment that gates every future release is trustworthy. Details: BUG-051 and GitLab issue #54.

## [1.43.0] — 2026-07-31 — A failing download no longer takes the app down with it

- A download whose link came back with an error used to replace Bucketer with the storage provider's error page, ending the job and losing everything queued behind it. Downloads now go through a hidden frame, so an error lands somewhere harmless and the queue carries on.
- A folder download now checks that it can actually read a file before it starts handing files to your browser, and spot-checks a few more as it goes. If the credentials have expired, the bucket is missing its CORS rules, or this computer's clock is too far off, the job stops and says so — instead of appearing to queue thousands of files that all silently fail.
- A job stopped that way keeps its list, so fixing the cause and starting again picks up where it left off rather than re-listing the whole folder.

## [1.42.1] — 2026-07-31 — A folder download you can stop, and that remembers what failed

- Listing a folder can now be stopped. A large folder can take minutes to list, and until now the only way out was closing the panel — which deleted the job while the listing was still writing to it.
- A download that finishes with failures now keeps its list, and offering it again retries just the files that failed. Previously the list was deleted as soon as the run ended, so recovering meant re-listing the folder and re-downloading everything, which is worst in exactly the large jobs this is for.

## [1.42.0] — 2026-07-31 — Downloads say what they are doing, and warn on phones

Bucketer now checks what your browser is actually capable of, rather than assuming, and
says so before you start a folder download.

- The download panel names the method it will use and explains its limits in that place, instead of leaving you to discover them.
- On a phone or tablet, it now warns before you commit: downloads there are unreliable past a few hundred megabytes, because the browser stops the tab when you switch apps and can close the page without warning if memory runs short. Neither is something Bucketer can detect or work around, so it says so rather than letting a large download fail quietly.
- Capability is decided by asking the browser for each feature, never by its name. Browser names are easy to fake and change meaning between releases; a widely used compatibility database is currently wrong about one of the features involved.

## [1.41.1] — 2026-07-30 — Downloaded files keep their real names

- Files with a space, an accent, or punctuation in their name were saved with that punctuation mangled — `my file.jpg` arrived as `my%20file.jpg`, and `café.txt` as `caf%C3%A9.txt`. They now keep the name they have in the bucket. This affected every download: single files, duplicate-finder rows, and folder downloads.
- Downloads interrupted part-way can now be resumed by the browser for up to seven days. Previously the link Bucketer handed the browser expired after an hour, so a transfer interrupted after that could not be restarted and failed with an error Bucketer could not see — the case that hurt most on slow connections, where a large file takes longer than an hour to begin with.
- A download queued for one bucket can no longer start against a different connection.

## [1.41.0] — 2026-07-30 — Download a whole folder, and pick up where you left off

Downloading a folder of a few thousand files used to mean clicking each one and
keeping track yourself. Bucketer now queues the whole folder, hands the files to
your browser a few at a time, and remembers which ones it has already sent — so
you can close the tab, come back tomorrow, and continue rather than start again.

- **Download this folder…** in the sidebar queues every file beneath the folder you are viewing.
- Before anything starts, Bucketer lists the folder and tells you what it found — "412 files, 840 GB" — so you can decide with the real numbers in front of you, and warns that most providers bill for egress.
- Files arrive as a flat list, because browsers cannot create folders when downloading. You choose whether each file keeps just its own name or the whole folder path in the name.
- An interrupted job reappears the next time you open the panel, showing how much is left, and can be resumed or discarded.
- The queue row is honest about what it knows. Your browser does the transferring, so Bucketer shows how many files it has handed over and nothing more — no percentage, no ETA, no speed, and a Cancel that says it stops sending rather than pretending to stop a transfer it does not control.

## [1.40.0] — 2026-07-30 — Download with a transfer tool

Downloading one file works at any size, because the browser's own download manager
does the work. Downloading hundreds of gigabytes is a different problem: at 5 Mbit/s,
1 TB takes roughly 18 days of continuous transfer, and no browser tab survives that —
sleep, browser updates, and tab discarding all interrupt it.

For transfers at that scale, Bucketer now hands the job to a tool built for it.

- A new **Download with a transfer tool…** option in the sidebar generates a ready-to-run job for the folder you are viewing: an rclone remote definition, the matching `rclone copy` command, and an `aws s3 sync` equivalent.
- The commands carry settings suited to an unreliable link, and re-running either one resumes where it left off instead of starting over.
- The generated config uses a placeholder for your secret key. You can choose to include the real key, which then shows a warning explaining what the file grants and that rotating the key revokes it.
- Bucketer deliberately does not export lists of presigned links for this. Those are bearer tokens valid for up to seven days that cannot be revoked, whereas a key can be rotated.

## [1.39.1] — 2026-07-27 — Share links work when Bucketer is already open

Opening a share link in a tab that already had Bucketer loaded did nothing — the
connect form stayed empty even though the banner said the details had been
pre-filled. All of Bucketer's link parameters live in the part of the URL after
the `#`, which never reaches a server; the trade-off is that the browser treats
such a link as "same page" and does not reload, so nothing re-read it.

- Pasting a share link into a tab that already has Bucketer open now fills the form, instead of silently doing nothing.
- Disconnecting no longer clears connection details that came from the link in your address bar. Re-entering that link could not bring them back, so they are kept.
- Re-entering a link identical to the one already in the address bar still does nothing — the browser tells the page nothing at all in that case. Reload the page (F5).

## [1.39.0] — 2026-07-26 — Connection model

Internal restructuring with no change to how the app looks or behaves. A saved
profile used to be one record holding both a credential and a bucket. It is now
a credential plus a connection that points at it, so one key shared across
several buckets is stored once instead of once per bucket — and the same bucket
can be reached by two different keys, for example a read-only key for browsing
and a read-write key for changes. Existing profiles migrate automatically on
first load, and credentials that were duplicated across profiles are merged.

- Saved profiles are now stored as `s3b_credentials` (endpoint, key ID, provider, region) plus `s3b_connections` (name, bucket, and a reference to the credential). The thing you name and click is still the pairing, exactly as before.
- Migration runs once on first load. It keeps your profile names and selection, merges credentials that were identical across profiles, and skips any single malformed record rather than abandoning the ones after it. Your old `s3b_profiles` record is left untouched for one release as a rollback path.
- Permissions (list, download, upload, delete) are now remembered per connection instead of in one global setting. Previously, a permission denial learned against one bucket was applied to every bucket. They are still learned only from operations that actually fail — nothing is probed — and still reset on each connect.
- "Clear all app data" and "Delete all profiles" clear the new records as well as the old ones, so a wipe still removes everything.
- Upgrading also clears the old global permissions key off your device. Nothing reads it any more, and leaving it behind would mean the storage inspector no longer listed something still stored on your disk.
- Deleting a connection now also removes its credential, unless another connection still uses it.
- The storage inspector names the new keys and says which connection the permissions shown belong to.

## [1.38.4] — 2026-07-26 — Changelog modal strips inline bold markers

- Bullets no longer show literal asterisks (e.g. "New **Run diagnostics** button").
  The modal renders plain text, so inline bold markers are now stripped the same
  way backticks already were.

## [1.38.3] — 2026-07-26 — Connection-diagnostics polish (#51, #52)

- Diagnostics results now reset when a different error appears in the same error block,
  restoring the Run-diagnostics button instead of showing stale results (#51).
- The cors-blocked verdict now suggests double-checking the bucket name, since wildcard-DNS
  providers (AWS, R2) answer probes even for buckets that don't exist (#52).
- Error blocks inside a working session (listing, download, hidden versions) get a softer
  verdict when all probes pass: a transient network interruption is more likely than a CORS
  problem on a connection that was already working — retry first (#52).

## [1.38.2] — 2026-07-26 — In-app changelog no longer truncates wrapped bullets (#50, BUG-044)

- The changelog modal now shows each bullet's full text.
  The build-time parser dropped a wrapped bullet's continuation lines, truncating every
  release's blurb at its first physical line; continuation lines are now joined back
  into the bullet, restoring ~20 KB of history across all 128 entries at once.

## [1.38.1] — 2026-07-26 — B2 Setup Guide CORS command fixed (BUG-043)

- The B2 Setup Guide's `put-bucket-cors` command no longer fails with "illegal '*' in an exposeHeaders value".
  B2 rejects wildcards in `ExposeHeaders` (unlike AWS), so the generated config now lists the app's meta
  headers explicitly (`x-amz-meta-bucketer-content-hash`, `x-amz-meta-file-mtime`) for B2 while other
  providers keep the `x-amz-meta-*` wildcard that keeps arbitrary object metadata readable.

## [1.38.0] — 2026-07-26 — Connection diagnostics

- New **Run diagnostics** button turns masked network errors into one precise verdict.
  Available on connect-screen, listing, download, and hidden-versions errors. Runs
  static checks (offline, mixed content, URL validity) plus unauthenticated `no-cors`
  reachability probes of the endpoint and bucket hostname — e.g. "endpoint
  unreachable" vs. "almost certainly missing CORS configuration" — instead of the
  generic three-way guess. Nothing runs until clicked; credentials are never
  attached to probes.

## [1.37.5] — 2026-07-12 — Mobile: long filenames no longer push actions off-screen (BUG-042)

- **Fixed:** on phone viewports, a row with a long filename forced the whole file table wider
  than the screen — part of the rename button was cut off and the remaining per-row actions
  were only reachable by scrolling sideways (reported from Firefox Android reviewing v1.37.3;
  probe-verified identical on Chromium — the desktop nowrap+ellipsis name treatment cannot
  shrink inside a table, so one long name set the column's minimum width). At ≤640px filenames
  now wrap across lines instead of truncating, so the table always fits the viewport.
- Internal: the mobile e2e now seeds a 64-character filename and asserts every action button
  in that row sits inside the viewport (bounding-box checks — page `scrollWidth` cannot see
  this overflow class because an inner wrapper scrolls, not the document).

## [1.37.4] — 2026-07-12 — Drag-drop uploads no longer die silently on entry failures (BUG-041)

- **Fixed:** when FileSystemEntry resolution failed during a drag-drop upload, the drop did
  nothing — no upload, no error. WebKit hit this deterministically (its `webkitGetAsEntry()`
  returns entries whose `.file()` errors for synthetic DataTransfers), but the silent-failure
  path existed for any entry-resolution failure on any engine. Both drop handlers now share
  `resolveDroppedFiles()`, which falls back to the flat `dataTransfer.files` list when the
  entries path yields nothing (BUG-041).
- Internal: the three WebKit e2e skips are removed — the WebKit lane now runs **skip-free**
  (the two drop specs pass via the fix; the presigned-download spec now asserts the app's
  network-level contract instead of Playwright's engine-dependent `download` event). Diagnosed
  with per-engine probes in the #47 e2e container.

## [1.37.3] — 2026-07-11 — Mobile: per-row file-table actions reachable (reflow)

- **Fixed:** on phone viewports the file-table actions column ran past the right edge, so the
  per-row buttons (properties, rename, download, copy link, move, delete) were unreachable —
  only batch selection + the toolbar worked on mobile (#49, slice 2 of the mobile-responsive
  work). At ≤640px the two Modified date columns are now hidden and the action buttons wrap
  onto additional lines inside the row, with slightly larger tap targets, so every per-row
  action is reachable. The copy-link/share popover — wider than a phone screen — now opens as
  a lower-viewport sheet on mobile instead of an anchored popover.
- Desktop layout is unchanged (all rules live in the mobile media query; the buttons gained an
  inline wrapper that does not affect desktop rendering).
- Internal: new mobile e2e (`issue-49-mobile-actions`) asserts no horizontal overflow, that every
  per-row button's bounding box sits inside the viewport, and exercises per-row delete plus the
  copy-link sheet on a Pixel 5 profile **without force-clicks** (force-clicks are how the earlier
  matrix stayed green while the buttons were off-screen).

## [1.37.2] — 2026-07-11 — Mobile: responsive shell (header wraps, modals fit)

- **Fixed:** on narrow (phone) viewports the header controls ran off the right edge —
  **Disconnect**, Copy link, and Find duplicates were unreachable — and the resulting page
  overflow displaced the centered modals so their action buttons (Delete, Move here) could not
  be tapped. In practice a mobile user could not disconnect, delete, or move. The header now
  **wraps** its controls onto additional rows, and modals are sized to the viewport (scrolling
  if tall), so everything is reachable on mobile.
- Internal: the app's first responsive breakpoint (`@media (max-width: 640px)`); the mobile e2e
  matrix (Pixel 5 / iPhone 13) now passes. The file-table actions-column reflow on mobile is a
  follow-up.

## [1.37.1] — 2026-07-11 — Fix: PDF preview blank in Firefox

- **Fixed:** previewing a PDF rendered blank in **Firefox** — a regression since v1.11.1. The
  preview iframe used `sandbox=""`, which disables scripts, and Firefox renders PDFs with its
  script-based pdf.js viewer, so nothing showed (Chromium uses a native viewer and was
  unaffected, which is why it slipped through). The iframe now uses `sandbox="allow-scripts"`,
  which lets pdf.js run while still blocking same-origin access, forms, top-navigation,
  popups, and plugins; the preview is served as `application/pdf` and the frame has no
  `allow-same-origin`, so it cannot execute as HTML or reach the app's origin. Closes #46.
- Internal (testing): cross-engine e2e groundwork — an engine/device selector in the e2e
  harness (`E2E_ENGINE`/`E2E_DEVICE`) and a PDF-preview e2e that runs under Firefox as well as
  Chromium.

## [1.37.0] — 2026-07-11 — Folder rename

- **New:** rename a folder in place — a ✎ affordance on folder rows opens an inline editor
  (like file rename). Because a folder can hold many objects, the rename runs as a
  cancelable **"Rename"** task in the operations panel (per-object copy-then-delete through
  the move pipeline) rather than blocking the row.
- **Safe by default:** the rename is blocked if a folder with the new name already exists at
  the same parent — inline if the sibling is visible, and authoritatively by the engine
  (which refuses and copies nothing if the target prefix is occupied). No merging.
- **Hardening:** object-name validation (shared by rename and folder creation) now rejects a
  name that is exactly `.` or `..`. Names that merely contain `..` (e.g. `report..final.pdf`)
  stay valid.
- Closes #18.

## [1.36.1] — 2026-07-11 — Resilient bucket listing (transient-error retry)

- **Fixed (reliability):** bucket listing — the initial load and "Load more" pagination —
  now retries transient throttling (`SlowDown`/503/429) and network blips with
  backoff+jitter, the same treatment upload, move, and delete already had. Listing was the
  one S3 read issued with no retry, so a momentary blip surfaced as an opaque connect or
  "Load more" failure (#23).
- Internal: extracted `src/lib/list-objects.js` (`listObjectsPage`) — the retry-wrapped
  single-page fetch — out of `Browser.jsx`.

## [1.36.0] — 2026-07-10 — Copy link: include access key ID

- **New:** the header **Copy link** button is now a small menu with two share-link variants:
  - **Connection only (no credentials)** — the existing link (endpoint, bucket, provider,
    region); safe to share publicly.
  - **Include access key ID** — also embeds the access key ID, so a recipient only needs to
    enter the **secret key** to connect. The secret key is never included in either link.
- **New (recipient):** opening an "include access key ID" link pre-fills everything except
  the secret key, auto-focuses the Secret Key field, and adapts the pre-fill banner to
  prompt for only the secret key.
- Security: all share params remain in the URL hash fragment (never sent to servers); the
  key ID param is validated on read (no whitespace, ≤ 128 chars).

## [1.35.0] — 2026-07-08 — Master queue: unified operations panel with cancellation

Phase 1 of the master-queue unification (`docs/intent/master-queue.md`): delete and
move/copy operations now share one panel, one store, and one visual language — the
foundation later phases (version purge, duplicate deletion, uploads) will build on.

- **New:** a unified operations panel replaces the separate delete and move panels — one
  row per operation with progress, expandable per-item error details, and controls.
- **New:** delete, move, and copy operations can now be **cancelled mid-run**. Cancellation
  is cooperative: work already in flight completes (Cancel stops at the next batch), and the
  row reports exactly how much was done, e.g. "Cancelled — deleted 3,000 of 18,400".
- **New:** "Dismiss all finished" bulk action once two or more operations have settled.
- **Changed:** finished operation rows now **persist until dismissed** instead of
  disappearing after 3 seconds — a delete result is evidence, not a fleeting notification.
  Success toasts are unchanged.
- **Fixed (hardening):** a cancelled folder delete/move can no longer report the folder as
  fully completed — completion now requires every object confirmed deleted/moved, not merely
  the absence of errors.
- Internal: new module-level task store with animation-frame-batched progress updates
  (delete/move progress no longer re-renders per object); delete confirmation extracted to a
  pre-queue modal; the duplicated delete/move panel CSS and JSX were consolidated.

## [1.34.0] — 2026-07-01 — Multi-origin sharding: add Wasabi

- **Wasabi now supports parallel upload connections** (on by default), joining Backblaze B2 and AWS S3.
  Verified Wasabi is HTTP/1.1 across regions (`s3.<region>.wasabisys.com`) with `*.s3.<region>.wasabisys.com`
  cert coverage. It reuses the default-origin-aware model — Wasabi defaults to virtual-hosted addressing,
  so the added second origin is path-style, probed on part 1 with graceful fallback to single-origin.
- Provider support is now: B2, AWS, Wasabi (all HTTP/1.1). Still excluded: Cloudflare R2 (HTTP/2 — no
  benefit) and MinIO/generic (virtual-hosting is deployment-specific).

## [1.33.0] — 2026-07-01 — Multi-origin sharding extended to AWS S3

- **AWS S3 now supports parallel upload connections** (Settings → "Parallel upload connections", on by
  default), joining Backblaze B2. Verified AWS is HTTP/1.1 with `*.s3.<region>.amazonaws.com` cert
  coverage, so a bucket is reachable via two distinct origins — path-style (`s3.<region>.…/bucket`) and
  virtual-hosted (`bucket.s3.<region>.…`) — for two ~6-connection pools.
- **Sharding is now default-origin aware.** Each provider has a guaranteed default addressing style
  (path-style for B2, virtual-hosted for AWS); the second origin uses the opposite style, and part 1
  probes that added origin, silently falling back to the default if it's rejected. So on any provider the
  worst case is single-origin (unchanged behaviour), never a failure. This also **fixes a latent issue
  where AWS would have placed both lanes on the same virtual-hosted origin** (no speedup), since the
  connected client already uses virtual-hosting for AWS.
- Still excluded: HTTP/2 providers (Cloudflare R2), where sharding gives no benefit, and MinIO/generic,
  where virtual-hosting is deployment-specific.

## [1.32.0] — 2026-07-01 — Upload history: richer diagnostics + expandable per-row detail

- **The upload history now records full per-upload diagnostics** — part size, part count, transient
  retry count, provider, endpoint, and bucket — on top of the existing mode / concurrency / sharding /
  speed. The IndexedDB log store is schema-flexible, so older entries are unaffected (absent fields are
  simply omitted).
- **Compact default line, expand for the rest.** The Strategy column stays a concise one-liner — e.g.
  `manual · 32 MiB · 32 conns · sharded ×2` (now disambiguating part **size** from **concurrency**, which
  the old "N parts" conflated) — and **clicking any row reveals a full diagnostic breakdown**: part size,
  part count, peak concurrency, transient retries, avg speed, duration, provider/bucket/endpoint, probe
  result, and the error message for failed uploads. Useful for problem-solving without cluttering the
  everyday view.
- `withUploadRetry` gained an `onRetry` hook so the transient-retry count — a flaky-network signal — is
  captured for the log.

## [1.31.0] — 2026-06-30 — Multi-origin sharding on by default (B2) with graceful fallback; fix BUG-035

### Multi-origin upload sharding — now a first-class feature

- **On by default for Backblaze B2** (Settings → "Parallel upload connections", still toggleable). Splits
  each large file's parts across two origins — path-style (`s3.<region>.…/bucket`) and virtual-hosted
  (`bucket.s3.<region>.…`) — for two ~6-connection pools, roughly doubling per-file throughput toward link
  speed with **no browser configuration required**.
- **Probe-based graceful fallback:** each sharded upload probes the virtual-hosted origin with part 1; if
  the provider rejects it, the file silently continues single-origin. Sharding can only help, never fail.
- Gated to DNS-safe bucket names; the upload log's strategy column now shows "sharded ×2" when it engaged.
  (The resume path remains single-origin for now.)

### Fixes

- **BUG-035:** a non-probe multipart upload (manual mode, small multipart, or sharded) threw
  `ReferenceError: probeResolved is not defined` at completion — the object uploaded but the item showed as
  failed. Introduced by the BUG-033 refactor in v1.29.0; restored the variable to function scope. The
  browser e2e suite is the only layer that exercises this path, so the **pre-push hook now runs the
  component and e2e suites** (not just unit tests) — an upload-completion regression can no longer ship.
- Fixed a stale browser-e2e selector (the filter-box placeholder gained a "( / )" shortcut hint); the
  browser e2e suite is green again.

## [1.30.0] — 2026-06-30 — Upload reliability: transient-error retry + resume-on-failure; experimental multi-origin sharding

### Reliability (BUG-034)

- **A transient network error no longer fails an entire large upload.** Every `UploadPart` and the final
  `CompleteMultipartUpload` now retry on transient fetch/connection errors (Firefox "NetworkError when
  attempting to fetch resource.", Chromium "Failed to fetch", timeouts, connection resets) with exponential
  backoff + jitter — abort-aware, in both the fresh and resume paths. Previously a single blip on any of
  thousands of parts (or on the one completion call) killed the whole upload, because the AWS SDK does not
  classify a bare fetch `TypeError` as retryable.
- **Failed uploads can now Resume, not just Restart.** A multipart upload that fails on a transient
  (non-permission) error keeps its server-side session and uploaded parts; the failed item now offers
  **Resume** (uploads only the missing parts) alongside **Restart** (re-uploads from zero). Recovering a
  near-complete 235 GiB upload becomes seconds instead of a full re-transfer.

### Experimental

- **Multi-origin upload sharding** (Settings → "Parallel upload connections", **B2 only, default off**).
  Splits a large file's parts across two origins — path-style (`s3.<region>.…/bucket`) and virtual-hosted
  (`bucket.s3.<region>.…`) — so the browser opens two ~6-connection pools instead of one, roughly doubling
  per-file concurrency toward link speed. B2's cert and routing accept both addressing styles; **this path
  is not yet validated end-to-end against a live signed upload — enable for testing only.** Gated to
  DNS-safe bucket names; silently stays single-origin otherwise.
- **`createS3Client` gains an optional `{ forcePathStyle }` override**, used to build the virtual-hosted
  client for sharding.

## [1.29.0] — 2026-06-30 — Fix: large part sizes collapsed upload concurrency to 1; configurable memory budget

- **BUG-033: a large part size silently forced fully sequential uploads.** Part concurrency is bounded by
  a memory budget (`concurrency × partSize` must fit within it), and that budget defaulted to 200 MiB.
  With a user-chosen 128 MiB part size, `floor(200 MiB / 128 MiB) = 1` clamped concurrency to a single
  stream regardless of the configured value — so a 20 GB file uploaded **one part at a time**, and choosing
  a *larger* part size made it slower, not faster. The default budget is now **1 GiB**, which keeps large
  parts parallel (128 MiB parts → 8 concurrent). Ordinary 5 MiB uploads are unaffected (peak ~80 MiB either
  way). The fix applies to both fresh and resumed multipart uploads.
- **New "Upload memory budget (MiB)" setting** (range 64–8192, default 1024) exposes the ceiling on total
  RAM held by in-flight upload parts, making the part-size / concurrency / memory tradeoff tunable instead
  of a silent cap. Settings → Upload memory budget.
- **Tests:** a regression assertion in `concurrency-strategy.test.js` (fails at the old 200 MiB default,
  passes at 1 GiB), a `storage.test.js` accessor round-trip, and a `settings-panel.test.jsx` field render.

## [1.28.0] — 2026-06-30 — Upload throughput: drop the redundant per-part CRC32

First step of an upload-performance pass for large and very-large files.

- **`requestChecksumCalculation: 'WHEN_REQUIRED'` set on the S3 client** (`src/lib/s3-client.js`). Since
  AWS SDK for JavaScript v3.729.0 the flexible-checksums middleware defaults to `WHEN_SUPPORTED`, which
  attaches an automatic CRC32 checksum to every `PutObject` and `UploadPart`. Bucketer never requests an
  upload checksum, so that CRC32 was pure overhead — a second full traversal of each part's bytes on the
  main thread, on top of the SigV4 `x-amz-content-sha256` SHA-256 — and the unsolicited
  `x-amz-checksum-crc32` header has been rejected by some S3-compatible providers (Cloudflare R2,
  Backblaze B2). `WHEN_REQUIRED` keeps checksums only for operations that mandate them; multipart object
  integrity remains ETag-based. Backward-compatible.
- **Test** (`test/s3-client.test.js`): asserts the client resolves `requestChecksumCalculation` to
  `WHEN_REQUIRED`.

## [1.27.0] — 2026-06-21 — Privacy: Referrer-Policy `no-referrer`

First item shipped from the v1.26.3 next-level review roadmap (GitLab Epic #5 → #12).

- **`<meta name="referrer" content="no-referrer">` added to the document head.** Presigned S3 URLs and
  bucket/prefix names — which live in the URL and hash fragment — no longer leak via the `Referer` header on
  any outbound navigation, including the sandboxed PDF preview iframe. Static hosting (S3/R2/B2) cannot set a
  `Referrer-Policy` response header, so the meta tag delivers the guarantee with no server configuration.
  Placed immediately after the `app-version` tag so the update-check byte-512 invariant is unaffected
  (build-id and app-version still end at bytes 179/224).
- **Build invariant** added to `build.test.js`: asserts the tag is present and set to `no-referrer`.

## [1.26.3] — 2026-06-20 — Fix: drag-dropped uploads landed at root; sub-folder not shown until reload

Two user-reported bug fixes (GitLab #2, #4).

- **Drag-dropped uploads now target the current folder, not the bucket root (#2, BUG-031).** `UploadQueue`
  exposed `addFiles` once via `onMount` ([] deps), so the reference the drag-drop handlers call captured a
  stale closure over the mount-time destination prefix (root). Every dragged file/folder uploaded to the
  root regardless of the folder being viewed; the "Choose files" picker (which used a fresh closure) worked.
  Fixed by reading the destination through a live ref (`destinationPrefixRef`) — the same pattern Browser.jsx
  already uses for its onMount-exposed actions.
- **A sub-folder created by an upload into the current view now appears without a manual reload (#4, BUG-032).**
  `onUploadsDrained` refetched the listing only on an exact prefix match, so uploading a folder *into* the
  current view (which drains the new sub-prefix, not the current prefix) left the new folder invisible until
  reload. It now refetches when any drained prefix is the current prefix or a descendant of it.
- **Refresh control is now labelled "↺ Refresh"** (was an unlabelled ↺ icon) and its tooltip notes it pulls
  changes uploaded from other devices — Bucketer is backendless, so cross-client changes (#4, part 1) surface
  on demand via Refresh rather than live.
- **e2e regression coverage** for all of the above, plus an Android-emulated check that uploading into a
  nested folder does not teleport the view to root (the desktop BUG-029 fix holds under mobile emulation;
  the reporter's residual mobile teleport (#3) needs native-device repro details).

## [1.26.2] — 2026-06-20 — Fix: file checkboxes were unclickable (BUG-030) + P1 e2e coverage

**Bug fix.** Clicking the checkbox on a **file** row did nothing — the row did not select and the
batch action bar never appeared (you could only select a file by clicking the cell padding around
the checkbox). The file-row checkbox fired the toggle on both the `<td>` (onClick) and the `<input>`
(onChange), so a direct click double-toggled to a no-op. The folder row already guarded against this
with `onClick={e => e.stopPropagation()}` on its input; the file row was missing it. Added the same
guard. See BUG-030. **Discovered by the new e2e batch-selection tests** — the first real bug the e2e
suite has caught.

**P1 e2e coverage** (extends the v1.26.1 suite; test-infra, no runtime change beyond the fix above):
- Node: presigned GET full + Range (206) + content-disposition override.
- Browser: multi-select batch delete & batch move, select-all, filter, sort, copy-link popover; the
  full properties metadata matrix (Content-Type/Size/ETag/File Modified/content-hash); the versioning
  journey (delete → marker → undelete from Hidden Versions); the credential-screen regressions
  BUG-018 (save-as-profile enablement), BUG-020 (save pre-connect), BUG-027 (post-disconnect form),
  BUG-026 (region re-inference after profile load); and BUG-009 (a 403 on UploadPart aborts the
  multipart session, leaving no orphan).
- Mock server: batch `DeleteObjects` now creates delete markers on a versioned bucket; e2e files run
  serially (`--test-concurrency=1`) to avoid browser-contention flakes.

## [1.26.1] — 2026-06-20 — End-to-end test coverage on the stateful mock S3 server

Test-infrastructure release. Builds out the in-repo stateful mock S3 server into a thorough
end-to-end suite that exercises real S3 protocol behaviour (SigV4 over the wire, CORS, multipart
state, copy, versioning, presigned GET) against the built app — no Docker, no Python, no real
credentials. The only source change is a focused set of inert `data-testid` hooks for stable
browser selectors; no runtime behaviour changes.

- **Mock server extensions** (`test/e2e/mock-s3/server.mjs`): `ListParts` pagination (the BUG-007
  substrate), fault hooks on the multipart/copy/get paths, presigned response-header overrides
  (`response-content-disposition`), a request-level vs per-key delete fault distinction, and a CORS
  fix so a narrowed `ExposeHeaders` genuinely hides `x-amz-meta-*` from the browser (the BUG-028 substrate).
- **Node-integration layer** (`test/e2e/node/`): the destructive failure modes asserted against real
  bucket state — delete-denied-after-copy duplicate, multipart-copy abort-on-failure, partial batch
  delete, transient-throttle recovery, the dedup byte-for-byte gate over real GetObject streams, and a
  >1000-part `ListParts` resume (BUG-007).
- **Browser layer** (`test/e2e/browser/`): real-browser proofs that unit tests can't give — BUG-028
  (metadata hidden vs visible by CORS `ExposeHeaders`) and BUG-012 (an HTTP-DELETE operation blocked
  when DELETE is absent from CORS), batch upload, stay-in-folder after upload (BUG-029), move via the
  picker and via HTML5 drag-and-drop, presigned download, and capability-denied handling.
- **Source `data-testid` hooks** (inert): `app-connected`, `file-row:<name>`, `folder-row:<name>`,
  `properties-modal`, `meta-file-modified`, `delete-confirm`.
- **Scripts/CI**: `npm run test:e2e` (+ `:node`/`:browser`); a non-blocking GitLab `e2e` job. The e2e
  build targets the gitignored `perf/` directory so the committed `dist/index.html` stays pristine.

## [1.26.0] — 2026-06-19 — Drag-and-drop moving

Adds a direct-manipulation path to the move feature (v1.25.0): **drag a file or folder row — or the current multi-selection — and drop it onto a destination** to move it there, without opening the picker dialog. The dialog remains for moves whose destination isn't currently on screen. Every drag-drop move reuses the existing pipeline unchanged — a drop builds the same request and runs through `runMoveOperation` (copy-before-delete, collision-skip, multipart >5 GB, MoveQueue progress).

- **Drop targets you can already see** — folder rows in the listing (move *into* a subfolder) and breadcrumb crumbs for the current folder's parent and any ancestor up to root (move *up*). A target highlights only while it is a valid destination; dropping a folder into itself/a descendant, or onto its current location, is rejected with a no-drop cursor.
- **Selection-aware** — dragging a row that is part of the current selection moves the whole selection; dragging an unselected row moves just that row, leaving any selection intact.
- **Internal vs. external drags** — object moves are distinguished from OS file drags by the `Files` DataTransfer type, so dragging an object no longer raises the "Drop files to upload" overlay (`handleTableDragEnter` and the table's `onDragOver` now gate on it).
- **Pure decision logic** in new `src/lib/move-drag.js` (`dragPayload`, `dropAccepted`) — unit-tested in isolation since `DragEvent`/`DataTransfer` don't exist under the test runner; the Browser/Breadcrumb wiring is a thin shell over it. `Breadcrumb.jsx` gained opt-in move-drop props (the picker's use is unchanged).

## [1.25.0] — 2026-06-19 — Move files & folders into another folder

Adds a **move** operation: relocate selected files and/or "folders" (S3 prefixes) into a different folder within the same bucket. S3 has no native move, so a move is, per object, a server-side copy to the remapped key followed by a delete of the source — generalizing the existing single-file rename into a multi-item, cross-prefix, folder-aware operation with its own progress queue (mirrors the delete-queue architecture).

- **Folder-tree destination picker** (`src/components/MovePickerModal.jsx`) — drill into prefixes (`ListObjectsV2` with `Delimiter:'/'`) and click **Move here**. The picker is the confirmation step; a structural guard (`src/lib/move-guards.js`) disables "Move here" with an inline reason for invalid destinations (a folder into itself or a descendant, or a no-op move).
- **Copy-before-delete, per object** (`src/lib/move-queue.js`, `runMoveOperation`) — each object's source is deleted only after its copy is confirmed, so an object is always in a clean state (source-only / both / destination-only). Source rows are removed incrementally as they complete; a worker pool (8) with throttling backoff (`src/lib/s3-retry.js`) handles large folder moves.
- **Any size, from day one** — objects ≤ 5 GiB use a single `CopyObject` (`MetadataDirective:'COPY'`); objects > 5 GiB use multipart `UploadPartCopy` (`src/lib/move-multipart.js`), carrying Content-Type and custom metadata forward via a source `HeadObject` (UploadPartCopy copies bytes only) and aborting any orphaned multipart session on failure. New constant `COPY_MULTIPART_THRESHOLD` (5 GiB), distinct from the 5 MiB upload `MULTIPART_THRESHOLD`.
- **Never overwrites** — a single destination-prefix scan pre-detects collisions (and intra-batch duplicate target keys); a colliding object is skipped with both source and destination left untouched. Skips are surfaced in the move panel (`src/components/MoveQueue.jsx`) distinctly from genuine failures. If a copy succeeds but the source delete is denied, the object now exists in both places — this is reported as a distinct error and the source is left in place (never auto-deleted).
- **Cross-provider** — server-side copy is permitted by the existing CORS template (`PUT` + `x-amz-copy-source` via the `x-amz-*` rule) on all supported providers; no CORS change is needed. Move is gated on both write (`upload`) and `delete` capabilities.
- **Key remapping** (`src/lib/move-key.js`) preserves a moved folder's own name and nested sub-prefix structure under the destination, including the 0-byte folder-marker object.

## [1.24.0] — 2026-06-18 — Duplicate detection: durable results + scrollable report

Follow-up to v1.23.0 from real-world use on a ~30k-object bucket.

- **Durable scan results** — a scan is no longer discarded when the report closes. Results are persisted per (endpoint, bucket) in a new IndexedDB store (`bucketer_dedup_scans`; DB schema bumped v2 → v3) and **restored on reopen**, so a large scan never has to be repeated. Keeper choices and byte-for-byte verifications are saved as they are made (transient progress flags are stripped, so a reload never shows a stuck spinner). The report shows a "Last scan: … · N objects · timestamp · restored from cache" line with **Re-scan** and **Clear saved** controls. Persistence is best-effort: when IndexedDB is unavailable it degrades to a no-op rather than failing the scan. New module `src/lib/dedup-scan-store.js`.
- **Scrollable, wider report** — the duplicates dialog is now `min(94vw, 920px)` wide and height-capped at `88vh`, with the match list scrolling inside the dialog instead of overflowing the viewport. Long keys/paths wrap rather than truncating.
- **Test infrastructure** — `test/helpers/with-dom.js` now installs a non-recursive `performance.now()`. jsdom's own `performance.now()` recurses into itself once installed as the global `performance`, overflowing the stack under an async component re-render; this removes that long-standing hazard and unblocks async component tests.

## [1.23.0] — 2026-06-17 — Duplicate detection (iteration 1: scan + verify, read-only)

Adds an on-demand, read-only **"Find duplicates"** scan that groups identical objects in the current folder or the whole bucket and reports how much storage is redundant. This first iteration is intentionally non-destructive so the detection and verification workflow can pass human review before any delete/move is enabled.

- **Tiered, provider-agnostic detection** (`src/lib/dedup-scan.js`) — narrows candidates cheaply: free size grouping → one `HeadObject` per same-size object (deriving a trusted single-part ETag-MD5, our content-hash stamp, and the multipart/encryption flags) → an opportunistic, **AWS-only** `GetObjectAttributes` checksum adapter. The engine only ever lists and HEADs; it never mutates an object.
- **Byte-for-byte verification is the only deletion gate** (`src/lib/verify-bytes.js`). No hash decides identity: MD5 and SHA-1 are broken for collision resistance and even SHA-256 is a hash, so matches are shown as **candidates** and a streaming byte-for-byte comparison (immune to any hash collision, low memory, early-abort) is what promotes a group to **verified**.
- **Content-hash stamp on upload** — every upload now records `x-amz-meta-bucketer-content-hash` with a self-describing value (`sha256-ht64k:<hex>`, the existing head/tail sample) as a cheap candidate filter for future scans. The hash is computed once and reused for the multipart resume record. Works on every provider, including those that expose no usable server-side checksum.
- **Strict, fail-loud provider adapter** (`src/lib/provider-checksum.js`) — accepts a provider checksum only in an exact full-object shape, falls back to the universal tiers otherwise, and `console.warn`s genuinely unexpected shapes so they can be reported and the adapter refined from real data. Other providers get an adapter only once probe output confirms one.
- **Report UI** (`src/components/DuplicatesModal.jsx`) — candidate/verified badges, per-group keep-selection (default: oldest copy), and read-only per-object download/preview/copy-link. **Delete others** and **Move others** render as disabled stubs in this iteration.

No existing object is ever rewritten (no checksum backfill) and the CORS template is unchanged.

## [1.22.4] — 2026-06-16 — Fix: upload completion no longer resets browser to root (BUG-029)

After an upload batch drained, the file browser remounted and dropped the user back at the bucket root — wiping the URL hash `?prefix=...`, the active selection, and any filter. The fix routes the upload-completion signal through a new `onUploadsDrained(prefixSet)` action on Browser: it invalidates the listing cache only for prefixes that received successful uploads, and refetches the current view in place only if the user is still in one of them. If the user navigated away mid-upload, the view does not change. See `BUG-LOG.md` BUG-029 for the full trace.

## [1.22.3] — 2026-06-14 — Chore: reconcile package-lock.json version

`package-lock.json` had been drifting since pre-v1.17.0 — both the root `version` field and the `packages.""` entry were stuck at `1.16.0` while `package.json` advanced to `1.22.2`. The release workflow never updated the lock, so the drift was invisible to the build invariants and to the integrity check (which only hashes `dist/index.html`). This entry reconciles the lock against `package.json` via `npm install --package-lock-only`. No dependency changes.

## [1.22.2] — 2026-06-14 — Internal: extract ConfirmDialog from StorageModal

Closes out the last open item from the v1.17.0 component-decomposition wave. `ConfirmDialog` previously lived as a closure inside `StorageModal.jsx`, capturing `confirmAction`, `cleared`, `setConfirm`, and `act` from the parent render scope. It now lives in its own module at `src/components/ConfirmDialog.jsx`, with those four values passed through a single `controller` prop. Adds a dedicated test suite covering idle / pending / cleared-flash states. No user-visible change.

## [1.22.1] — 2026-06-13 — Move integrity check pre-auth into the version modal

Relocates the build integrity check from the Settings panel (only available after connecting to a bucket) to the changelog/version modal opened from the header version badge. The check now reaches the user *before* they enter credentials — which is the moment that matters most for deciding whether to trust the running build. Removes the opt-in toggle, since the check has always been one explicit button click with no background activity. The settings key `s3b_verify_integrity_enabled` is no longer read or written; old values are harmless.

## [1.22.0] — 2026-06-13 — Build integrity check (honest-host)

Adds an opt-in in-app check that verifies the bytes the browser is currently serving match the canonical artifact GitLab CI built and published for the declared version. Surfaces under Settings → "Enable build integrity check"; a "Verify now" button then fetches the bytes via `cache: 'no-store'`, hashes them with Web Crypto SHA-256, and compares against a manifest the release pipeline now uploads next to the HTML artifact.

- **Honest framing** — the match/mismatch UI explicitly states that this proves the host is serving the canonical artifact, not that the running JavaScript was not modified. A malicious host could rewrite both.
- **Build pipeline** — `build.mjs` now emits `dist/integrity.json` alongside `dist/index.html` (sha256 in an extensible `hashes` object — sha512/blake3 can be added later without a schema migration).
- **Release pipeline** — `scripts/release.mjs` uploads the manifest to the same GitLab Generic Package Registry path as the HTML and lists it among the Release assets.
- **CI reproducibility guard** — `.gitlab-ci.yml` gains a `reproducibility` stage that builds twice and diffs both `index.html` and `integrity.json`. The release job now depends on this stage. Catches any future regression that leaks nondeterminism into the build.
- **Result states** — match (green), mismatch (red with both hashes), no-manifest (yellow, for versions predating this feature), unknown-algorithm (yellow), network error (yellow).
- Default off — enabling the toggle is the only thing that triggers any network call to GitLab.

## [1.21.1] — 2026-06-12 — Fix custom metadata invisible in browser (BUG-028)

Adds `x-amz-meta-*` to the CORS `ExposeHeaders` template. Without it, browsers silently stripped all `x-amz-meta-*` response headers before JavaScript could read them, making stored file modification times (and any other custom metadata) invisible to HeadObject calls and DownloadPage fetches. Existing bucket owners must re-apply their CORS configuration to pick up the fix.

## [1.21.0] — 2026-06-12 — File modification time tracking

Stores the original filesystem modification time of every uploaded file as `x-amz-meta-file-mtime` S3 custom metadata, then surfaces it across the app. The file properties modal shows a formatted "File Modified" date row. The DownloadPage (shared presigned links) shows the original mtime below the filename. The browser table gains a "File Modified" column with opt-in loading: click the column header to start, or enable auto-load in Settings. Loading is viewport-based (IntersectionObserver), capped at 3 concurrent HeadObject calls, and backed by a two-level cache (session ref + localStorage keyed on `bucket:key:S3LastModified`) that automatically invalidates when a file is replaced.

## [1.20.0] — 2026-06-11 — In-page preview on download links

Extracts media rendering into a shared `PreviewMedia` component and adds preview directly to the DownloadPage, so recipients of a "Share via Bucketer" link see an inline image, video, audio, or text preview without needing S3 credentials.

- **PreviewMedia component** (`src/components/PreviewMedia.jsx`) — shared renderer for image, audio, video, PDF, and text kinds; replaces the equivalent inline JSX in `Browser`.
- **DownloadPage preview** — detects the file type from the extension and renders the appropriate preview element using the presigned URL as the source directly. Text files are fetched in a `useEffect` (range-limited to 100 KB, same as the browser preview).
- **Browser refactor** — preview rendering in `Browser.jsx` now delegates to `PreviewMedia` with no behaviour change.

---

## [1.19.0] — 2026-06-11 — Presigned URL sharing

Adds a "Share via Bucketer" button to the copy-link popover that encodes a presigned download URL into a compact, shareable Bucketer link. The presigned URL is placed in the URL fragment (`#dl=`), which browsers never transmit to servers, keeping credentials and signatures invisible to server logs.

- **Share via Bucketer** button in the file copy-link popover (single-file only; preset durations: 1 h, 24 h, 7 d).
- **DownloadPage** — recipients open the link in Bucketer and see a clean download card showing the file name, expiry countdown, and a Download button. No S3 credentials required.
- **Expired link handling** — if the presigned URL has passed its expiry, the download button is replaced with an "This link has expired" notice.
- **base64url encoding** — synchronous, universally supported (including Safari), no compression API required.

---

## [1.18.0] — 2026-06-11 — Adaptive upload concurrency

Adds an automatic concurrency mode that rebalances file and part concurrency as a batch progresses, with a one-shot probe on large files to find the optimal part concurrency for the current connection.

- **Adaptive/Manual toggle** in Settings (adaptive is the default). In adaptive mode the part and file concurrency sliders are hidden.
- **Sort-by-size**: files in a batch are enqueued smallest-first so small files complete quickly and part concurrency scales up sooner for large files.
- **Budget rebalancer**: as active uploads drop, `partsPerFile` scales up automatically (4 files → 4 parts/file, 2 files → 8 parts/file, 1 file → 16 parts/file), keeping total in-flight streams near 16.
- **Per-file probe** (files ≥ 100 MB): uploads one warm-up part then times a baseline and candidate (+4) concurrency phase; holds the faster result for the rest of the file. Inconclusive probes (measurement < 10 ms) fall back to baseline.
- **Memory cap**: part concurrency is clamped so total ArrayBuffer usage across all concurrent files stays within 200 MiB, preventing tab crashes on very large files where `calcPartSize` raises the part size beyond 5 MiB.
- **Strategy column** in Upload history showing mode, peak part concurrency, and probe outcome per file.
- **Console debug output** via `localStorage.setItem('s3b_debug_concurrency', '1')`: logs `rebalance` events (only when `partsPerFile` changes) and per-file `file-complete` summaries with speed and probe results.
- New pure module `src/lib/concurrency-strategy.js` (`calcAdaptiveConcurrency`, `createProbeState`, `resolveProbe`, `capConcurrencyByMemory`) — fully unit-tested.

---

## [1.17.0] — 2026-06-08 — Component decomposition: extract sub-components from UploadQueue and Browser

Internal refactoring pass with no user-facing behaviour changes. Six sub-components extracted into dedicated files:

- `BatchSummary.jsx`, `UploadItem.jsx`, `ErrorDetailsPanel.jsx` — from `UploadQueue.jsx` (1053L → 697L)
- `CopyLinkPopover.jsx`, `Breadcrumb.jsx`, `SortTh.jsx` — from `Browser.jsx` (1130L → 1015L)

All 585 unit tests + 233 component tests pass. Test imports updated to reference the new files directly.

---

## [1.16.0] — 2026-06-08 — Code simplification: shared utilities, deduplication, indexeddb split

Internal refactoring pass with no user-facing behaviour changes. All 584 tests pass before and after. Every new file carries an architectural header comment explaining why it exists and what must not live in it — so future edits (and Claude) know where to place new code.

**Shared utility extraction (Phase 1):** each utility is tested independently before any component uses it.

- **`lib/constants.js`**: centralises `MULTIPART_THRESHOLD`, `LARGE_FILE_WARN`, `PRESIGN_EXPIRES`, `TEXT_PREVIEW_LIMIT`, `COPY_LINK_PRESETS`, and concurrency defaults previously scattered across UploadQueue.jsx and Browser.jsx. One place to change a threshold.
- **`lib/upload-status.js`**: `isActive` / `isFailed` / `isSettled` / `isPaused` / `isDone` / `isAborted` predicate functions, replacing inline `i.status === 'uploading' || i.status === 'resuming' || ...` chains duplicated 4+ times in UploadQueue.jsx.
- **`lib/upload-cleanup.js`**: `abortMultipartSession(client, params)` — abort + `deleteResumeRecord` were copy-pasted in three best-effort cleanup paths; now a single tested helper with a doc comment explaining which callers must stay inline (those that surface errors to the UI).
- **`lib/sort.js`**: `nameComparator` / `numericComparator` factories extracted from Browser.jsx. Locale-comparison options (`sensitivity: 'base'`) defined in one place.
- **`lib/validate-object-name.js`**: shared validation (non-empty, no slashes) for both rename and folder-create; rules cannot silently diverge between the two callers.
- **`lib/purge-versions.js`**: `purgeAllVersions()` and `collectHiddenVersions()` extracted from HiddenVersions.jsx. The 57-line async pagination + batched `DeleteObjectsCommand` loop is now independently testable with a mock S3 client (6 new tests).
- **`lib/indexeddb.js` → barrel over four focused modules**: `indexeddb-core.js` (shared `openDB`, schema constants), `resume-records.js`, `file-identity.js`, `active-uploads.js`, `upload-log.js`. Each module owns one concern; the barrel preserves all existing import paths.
- **`lib/storage.js` factory refactor**: 8 near-identical `load<Setting>` / `save<Setting>` function pairs collapsed into a `makeSettingAccessors()` factory. All exported function names are identical — callers are unchanged.
- **`hooks/useDoubleClickSafety.js`**: the "prime for 3 s, confirm on second click" timer pattern was duplicated between the main UploadQueue cancel-all button and BatchSummary's per-batch cancel button. Extracted as a hook + pure `applyClickSafety()` function (tested with injected timer stubs).
- **`hooks/useInterpolatedProgress.js`**: rAF byte-counter animation extracted from UploadItem. Pure `interpolateBytes()` function tested separately from the Preact hook.
- **`hooks/useWindowDragDrop.js`**: ~60 lines of `dragenter` / `dragleave` / `dragover` event listener setup, counter management, and the `handleWindowDrop` file-entry resolver extracted from App.jsx.
- **`hooks/useModalStates.js`**: App-level changelog / about / storage modal open-state grouped so new modals have a canonical home.

**Component refactoring (Phase 2):** each component is shortened using Phase 1 utilities; tests run before and after each change.

- **UploadQueue.jsx** (−75 lines): uses `useDoubleClickSafety`, `useInterpolatedProgress`, status predicates, `abortMultipartSession`, and constants. `ErrorDetailsPanel` extracted as a named sub-component. `MultipartFailureConsequence` moved to its own file (`components/MultipartFailureConsequence.jsx`) since it has no dependency on UploadQueue state.
- **Browser.jsx** (−71 lines): `CopyLinkPopover` and `BatchCopyLinkPopover` merged into one parameterised component — `fileKey` for single, `fileKeys` for batch. Uses `nameComparator` / `numericComparator`, `validateObjectName`, and constants.
- **App.jsx** (−67 lines): dead `statusLabel` variable removed (declared but never read). Drag-drop logic extracted to `useWindowDragDrop`; modal open-state extracted to `useModalStates`.
- **HiddenVersions.jsx** (−41 lines): delegates purge to `purgeAllVersions()`; uses `collectHiddenVersions`.
- **StorageModal.jsx**: internal `Confirm` sub-component renamed `ConfirmDialog` for clarity.

**Tests:** 76 new tests added across 8 new test files (584 total). Source-invariants updated to assert the new structure — e.g. that `BatchCopyLinkPopover` cannot be re-introduced as a separate function, that UploadQueue imports its hook and predicate dependencies, and that `indexeddb.js` is a barrel (no `openDB` definition).

## [1.15.6] — 2026-06-07 — Credential form and profile management bug fixes

- **Region inference restored for loaded profiles (BUG-026)**: loading a saved profile silently marked the region as "user-edited" regardless of whether its stored value matched what the endpoint would give. The `_initExtractedRegion` IIFE bailed out early when `initial.regionOverride` was set, making the comparison against the extracted value impossible. Removed the early bail; now the stored region is compared to the extracted one and treated as inferred (allowing endpoint changes to update it) when they match. The "Auto-filled from endpoint URL" hint also reappears for profile-loaded regions that are endpoint-derived.
- **Post-disconnect form repopulated from selected profile (BUG-027)**: disconnecting cleared `credentials` to all-empty but left `selectedProfileId` pointing to the last profile, leaving the splash screen with a highlighted profile row and a blank form. Clicking the row was a no-op (same key, no CredentialForm remount). `handleDisconnect` now repopulates `credentials` and `liveFormData` from the selected profile minus the secret key, so the user only needs to re-enter the secret key to reconnect.
- **Default profile name now includes provider (Issue 3)**: `defaultName` in `ProfilePicker` read `formData.provider`, which is absent when `liveFormData` comes from live form edits (those carry `providerOverride` instead). Now resolves `providerOverride || provider || detectProvider(endpoint)` so the suggested name reflects what the form shows — "B2 — my-bucket" instead of just "my-bucket".
- **Profile delete requires confirmation (Issue 4)**: clicking ✕ on a profile row previously deleted it immediately with no undo. Now shows an inline "Delete? [Confirm] [Cancel]" confirmation in the row; the Confirm button is styled in danger-red. Clicking the row itself also dismisses the confirmation without selecting the profile.

## [1.15.5] — 2026-06-07 — Bidirectional endpoint↔region inference in credential form

- **Region auto-filled from endpoint**: the region field is now always visible and is automatically populated when the endpoint URL embeds a region (B2, Wasabi, AWS, DO Spaces). Previously the extracted region was only shown as a sidebar hint; now it appears as an editable value with an "Auto-filled from endpoint URL" indicator.
- **Endpoint auto-filled from provider + region**: selecting a provider from the override dropdown and typing a region constructs and auto-fills the canonical endpoint URL ("Auto-filled from provider and region"). Provider-specific exceptions are handled: Wasabi's `us-east-1` produces `https://s3.wasabisys.com` (bare legacy hostname) rather than the naïve template. R2 auto-fills the region with `'auto'` (endpoint requires account ID and cannot be constructed). MinIO and Generic providers do not infer endpoints.
- **Endpoint patterns verified against official docs** (all fetched 2026-06-04/07): B2 via backblaze.com/docs, Wasabi via docs.wasabi.com, AWS via docs.aws.amazon.com/general, DO Spaces via docs.digitalocean.com, R2 via developers.cloudflare.com.
- **Circular update prevention**: a `userEditedRef` ensures inference only flows from user-typed fields into fields the user has not yet touched. Editing an auto-filled field marks it as user-owned and stops inference from overwriting it.

## [1.15.4] — 2026-06-06 — Profile reliability: provider inference, update-in-place, reload consistency, hint labels

- **Provider override no longer carries over from auto-detection**: `CredentialForm` previously initialized the provider-override dropdown from the stored/detected provider, so switching a form pre-filled with B2 credentials to a Wasabi endpoint would silently submit `provider: 'b2'`. The dropdown now only pre-selects a value when it genuinely differs from what `detectProvider` would return for the current endpoint — i.e., only for real overrides (MinIO on a generic URL, a reverse proxy, etc.). Auto-detected providers always start at "Auto-detect from endpoint".
- **Profile save updates in place**: "Save current as profile…" previously always created a new profile (`id: Date.now()`), making it impossible to update an existing one. When a profile is currently selected, the button now reads "Update profile…" and saves with the existing profile's id, replacing it rather than duplicating it. The name input pre-fills with the profile's current name.
- **Reload prefers flat credentials over profile data**: on page load, the app previously always loaded the last-selected profile's data, which overwrote credentials saved by a manually-entered connection that was never saved as a profile. Flat credentials (written on every `handleConnect`) are now used when present; the profile is used only as a fallback when flat credentials are absent (i.e. after a disconnect or first load).
- **Profile list hint shows full provider names**: the hint line under each profile name now uses `PROVIDER_LABELS` ("Backblaze B2 · bucket") instead of the raw key uppercased ("B2 · bucket").

## [1.15.3] — 2026-06-06 — Upload UI cleanup: hide when denied, drop zone removed, empty-state hint

- **Upload UI hidden when denied**: entire upload section (destination folder, file/folder picker buttons) is now hidden when `capabilities.upload === 'denied'` rather than shown in a disabled/greyed state. When unknown or permitted, everything shows as before.
- **Dedicated drop zone removed**: the "Drop files or folders here" element in UploadQueue is gone. The window-wide overlay (v1.15.2) covers the same surface area; the zone was redundant. `handleDrop` and `dragOver` state removed from UploadQueue.
- **Empty-state hint**: when the queue is empty and upload is available, a line reads "Drag files or folders anywhere in this window to upload, or use the buttons above." — the first-use teaching moment.
- **Window overlay respects upload capability**: the document dragenter listener and the overlay render are both gated on `capabilities.upload !== 'denied'`.
- **Error handling on detached drops**: `.catch(() => {})` added to the `collectFileEntries().then()` chains in `handleWindowDrop` (App.jsx) and `handleTableDrop` (Browser.jsx) to prevent silent promise rejections.

## [1.15.2] — 2026-06-05 — Window-wide drag-and-drop overlay

- **Drop anywhere on the window to upload**: document-level `dragenter`/`dragleave`/`dragover` listeners in App.jsx activate a full-screen fixed overlay (z-index 500, below modals at 1000) whenever files are dragged over the viewport while connected.
- **Modal suppression**: dragenter checks `document.querySelector('.modal-overlay')` — the overlay is not activated while any modal is open.
- **Overlay captures the drop**: `ondrop` on the overlay fires `collectFileEntries` as a detached `.then()`, routing files to the same `addFilesRef` destination as all other drop paths.
- **Existing zone-specific handlers unchanged**: Browser table drop and UploadQueue upload-zone drop continue to work as before; the window overlay is the primary path when connected.

## [1.15.1] — 2026-06-05 — Synchronous drop capture, parallel folder traversal, pending-drop indicator

- **Drop handlers are now synchronous** (`handleTableDrop` in Browser.jsx, `handleDrop` in UploadQueue.jsx): `FileSystemEntry` objects are captured synchronously before any await, then `collectFileEntries` fires as a detached `.then()`. The handler returns immediately so rapid consecutive drops are captured right away rather than waiting for the previous traversal to complete.
- **Parallel top-level traversal in `collectFileEntries`**: changed `for…await` over root entries to `Promise.all`, so independent folder subtrees are walked concurrently rather than one at a time.
- **Pending-drop indicator in UploadQueue**: while folder traversal is running a `pendingDrops` counter drives a "Counting files in N folders…" message beneath the drop zone, giving the user immediate feedback that the drop was accepted.

## [1.15.0] — 2026-06-05 — Refactor + accessibility: usePreview hook, cancellation guard, htmlFor labels, progress ARIA

- **T4-1** Extract all preview state, `handlePreview`, and `closePreview` into `src/lib/usePreview.js`; Browser.jsx now consumes the hook
- **T4-2** Add gen-ref cancellation guard to `handlePreview` — every await is followed by `if (gen !== genRef.current) return` to drop stale async callbacks when the user opens a new preview
- **T4-6** Add `htmlFor` + `id` to all standalone `<label>` elements in CredentialForm.jsx (6) and SettingsPanel.jsx (7) — screen readers and click-to-focus now work correctly
- **T5-9** Add `role="progressbar"` + `aria-valuenow/min/max` + `aria-label` to progress bar elements in UploadQueue.jsx — upload progress is now exposed to the accessibility tree

## [1.14.4] — 2026-06-04 — Quality batch: concurrency cap, format guards, build invariants, provider accuracy, UI polish

- **T4-3** Cap `discoverPrefixKeys` concurrency at 8 with worker-pool; removes bare `Promise.all(prefixes.map)` that could throttle on large folder-delete operations
- **T4-4** Guard `formatBytes` against `null`/`undefined`/`NaN`/negative/`Infinity` — all return `'—'` instead of crashing
- **T4-5** Remove stale "No delete, rename, copy" and "N=2 concurrency" claims from `docs/QUESTIONS.md`
- **T5-1** Add build test: production bundle must have no source map comments (regression guard)
- **T5-2** Add build invariant: `dist/index.html` must not exceed 600 KB ceiling
- **T5-3** Export `shellQuote` from `cors-config.js`; use in `corsCmd()` to prevent shell injection from bucket/endpoint names
- **T5-4** Add `<meta http-equiv="Content-Security-Policy">` to `src/index.html` for S3/R2/B2 static-hosting deployments
- **T5-5** Replace module-level `let _sessionFirstMount` in `Browser.jsx` with `isFirstMount` prop derived from `browserKey === 0` in App.jsx
- **T5-6** Distinguish empty-bucket copy (`"This bucket is empty. Upload files to get started."`) from empty-prefix copy
- **T5-7** Show filename in delete confirmation modal for single-file deletes
- **T5-8** Add inline hint to CapabilityPanel explaining permissions are detected automatically
- **T5-11** Add dotted-bucket SSL caveat to Wasabi SetupGuide step
- **T5-12** Correct `requiresPathStyle` comment — B2 supports both styles; we use path-style because users supply a plain endpoint
- **T5-13** Correct `defaultMaxKeys` comment — B2 Class C is not billed per call; 200 is a UX latency choice
- **T5-14** Map Wasabi legacy alias region slugs (`nl-1→eu-central-1`, `de-1→eu-central-2`, `uk-1→eu-west-1`, `fr-1→eu-west-2`, `uk-2→eu-west-3`, `it-1→eu-south-1`) to canonical SigV4 names to prevent signing failures

## [1.14.3] — 2026-06-04 — Provider-specific fixes: Wasabi billing warnings, R2 versioning gate, AWS region patterns, SetupGuide improvements

- **T3-1:** Delete confirmation dialogs now show a Wasabi-specific 90-day minimum retention warning when `provider === 'wasabi'` — both `DeleteQueue` (file/folder delete) and `HiddenVersions` purge-all confirmation. Prevents silent billing surprises for deleted test data.
- **T3-2:** `HiddenVersions` now accepts a `provider` prop (threaded from `Browser`). Cloudflare R2 buckets render a "versioning not supported" message instead of a confusing empty panel, because R2 does not implement `ListObjectVersions`.
- **T3-3:** `extractRegion()` for AWS S3 now handles virtual-hosted bucket URLs (`bucket.s3.region.amazonaws.com`), dualstack endpoints (`s3.dualstack.region.amazonaws.com`), FIPS endpoints (`s3-fips.region.amazonaws.com`), and legacy dash-style endpoints (`s3-region.amazonaws.com`). Pasting a URL from the AWS Console no longer silently falls back to `us-east-1`.
- **T3-4:** `GuideMinIO` in `SetupGuide` now includes an explicit mixed-content warning: browsers block HTTP requests from an HTTPS-served Bucketer to an HTTP MinIO server, and the error only appears in DevTools.
- **T3-5:** `GuideB2` now mentions that application keys must have the `listAllBucketNames` capability — a single-bucket key without it causes AWS SDK v3 initialisation to fail entirely.
- **T3-6:** `GuideR2` now tells users where to find their Account ID (dashboard sidebar), that a payment method is required even on the free tier, and the difference between account-scoped and bucket-scoped token scope.

## [1.14.2] — 2026-06-04 — Correctness and security fixes: settings preservation, resume parallelism, purge-all error recovery, endpoint URL guard, CSP docs

- **T2-1:** `clearCredentials()` now only removes credential fields (endpoint, bucket, keyId, provider, regionOverride). Settings keys (partSize, concurrency, etc.) survive disconnect — split `LS_KEYS` into `CREDENTIAL_KEYS` and `SETTINGS_KEYS`; `resetSettings()` now uses the canonical `SETTINGS_KEYS` set.
- **T2-2:** Multipart resume path now uses the same `uploadPartsWithPool` worker pool as fresh uploads, matching the configured `PART_CONCURRENCY`. Extracted helper exported from `src/lib/upload-queue.js` with unit tests asserting concurrency.
- **T2-3:** `HiddenVersions.handlePurgeAllConfirm` now continues through all batches on S3 `Errors` entries instead of throwing on the first — reports aggregate failure count in the dialog rather than abandoning remaining batches silently.
- **T2-4:** `readUrlParams()` now validates the `endpoint` parameter (must be a parseable `http:` or `https:` URL) and the `bucket` parameter (no slashes or `..` traversal sequences). Prevents crafted share links from pre-filling the credential form with attacker-controlled values.
- **T2-5:** Fixed `README.md` nginx and Caddy CSP examples to include `img-src data: https:; media-src https:; frame-src https:;`. Previous `img-src data:` only directive silently blocked all presigned S3 preview URLs. Added note about `unsafe-inline` being structurally required and a future hash-based alternative.
- **T2-6:** `handleDeleteConfirm` in `App.jsx` now wraps `runDeleteOperation` in try/catch. An uncaught throw previously left the delete panel stuck in `discovering` or `deleting` phase indefinitely with no dismiss path.

## [1.14.1] — 2026-06-04 — Fix rename: add missing DeleteObjectCommand import; add Command import invariant

- **Bug fix (T1-1):** `Browser.jsx` was missing `DeleteObjectCommand` from its `@aws-sdk/client-s3` import. Every rename threw `ReferenceError` after the copy step succeeded, leaving a duplicate file. Lost during the v1.14.0 unified-delete refactor.
- **Test invariant (T1-2):** Added source-level assertion to `test/source-invariants.test.js` that scans every `src/` file importing from `@aws-sdk/client-s3` and asserts every `new XCommand()` usage has a matching named import. Prevents this class of bug from silently shipping again.

## [1.14.0] — 2026-06-03 — Unified delete, preview prefetch, collapsible upload queue, global queue actions

**Unified delete workflow**
- Replaced three separate delete code paths (single-file, multi-file, multi-folder) with a single unified flow
- All delete requests — one file, many files, one folder, many folders, or any mix — go through the same confirm → discover → delete → done pipeline
- Folder checkboxes added to the file listing; select-all now covers both files and folders
- Batch bar counts files and folders separately ("X files, Y folders selected")
- Non-blocking execution: the confirm modal starts the operation then dismisses; progress appears in a panel in App.jsx that survives folder navigation (same pattern as UploadQueue)
- Each delete operation shows spinner during discover/delete phases, ✓ on clean completion (auto-dismisses after 3 s), ✕ with expandable error detail on failure
- Delete batches run at CONCURRENCY=8 (up from 3) with exponential-backoff retry on 503/429/SlowDown throttling responses
- Fixed: selection bar ("X files, Y folders selected") now clears as items are removed from the listing after a successful delete
- `src/lib/delete-queue.js` — new execution module
- `src/components/DeleteQueue.jsx` — new UI component: confirm modal overlay + collapsible progress entries

**Preview signed-URL cache**
- Signed URLs for previewed items are cached for 55 minutes (5-minute buffer before the 1-hour expiry); re-opening the same file within that window skips the HeadObject and URL-signing round-trip entirely and lets the browser serve the image from its own HTTP cache
- Cache is cleared on folder navigation to prevent unbounded growth

**Preview prefetch**
- After the current preview item loads, the next and previous items are prefetched in the background so navigation feels instant
- Level 1 (all previewable types): HeadObject + signed URL generated and cached — eliminates the "thinking" delay on navigation
- Level 2 (images and text): image content downloaded via a hidden Image element if within the configured size limit; text fetched via the existing range request and stored in the cache so navigation requires zero network activity
- Audio, video, and PDF: Level 1 only — URL cached, no content download
- New setting "Preview prefetch" in Settings: Off / 1 MB / 5 MB (default) / 10 MB / 25 MB — takes effect immediately without a page reload

**Small image preview**
- Images smaller than 128×128 px now fill the preview container (`object-fit: contain` at 100% width/height) so they are no longer uselessly tiny
- Images detected as pixel art (natural size < 128×128) get `image-rendering: pixelated` so they scale up crisply without blurring

**Collapsible upload queue**
- Each batch of dropped/selected files is now a collapsible row in the upload panel, independent of other batches
- Batches with few files start expanded; larger batches start collapsed — configurable via new "Upload queue expand threshold" setting in Settings (default: 5)
- Collapsed view shows a one-liner summary (file count, progress, speed, ETA)
- Batches auto-collapse 3 seconds after all files complete
- A Dismiss button appears once a batch is fully settled (no active or queued items); removes it from the panel
- Cancel button is now per-batch rather than clearing the entire queue
- Desktop notifications changed from per-file to one summary notification per batch when it settles ("3 files uploaded", "2 uploaded · 1 failed", etc.)

**Global queue actions bar**
- A compact action bar appears above the batch list when multiple batches are present or when actions span batches
- "Dismiss all done" — removes all settled batches in one click (shown when 2+ batches are fully settled)
- "Retry all failed" — re-queues every failed item across all batches (shown when any item has error status)
- "Cancel all" — cancels all active and queued batches; uses the same two-click confirm pattern as per-batch cancel (shown when any upload is active or queued)
- "Collapse all" / "Expand all" — toggle visibility of all batch rows at once (shown when 2+ batches exist with at least 2 in the same state)

**Upload speed display improvements**
- Batch transfer rate now uses a rolling 6-second derivative of confirmed bytes rather than summing per-item speeds; small files (single `PutObject`, no progress events) contribute the same as large files (continuous multipart updates), so the rate is accurate and uniform regardless of file size
- Completed items in the per-file list now show their measured average upload speed ("✓ Complete · 2.1 MB/s"), giving a consistent display between in-progress large files and finished small files

**Browser extension upload blocking detection**
- Uploads blocked by ad/content blockers (uBlock Origin, etc.) now show an actionable warning rather than a cryptic network error: "Request may have been blocked by a browser extension" with guidance to disable the extension for the page or allowlist the destination domain
- Detection covers all three browsers: Firefox ("NetworkError when attempting to fetch resource"), Chrome ("Failed to fetch"), Safari ("Load failed"); correctly ignored when an HTTP response was received (genuine server errors are unaffected)

**Failed upload visibility**
- Batches containing failed items now show a red left accent border, making them immediately scannable across a long queue without expanding anything
- Failed items float to the top of their batch's expanded list so they are visible without scrolling
- Batches are force-expanded the first time an error appears, so failures are never hidden behind a collapsed "Show" button

**In-app changelog grouping**
- The changelog modal now renders a second level of hierarchy: `**Bold section headers**` in `CHANGELOG.md` become labelled groups with their items nested beneath them; entries without headers render as a flat list as before (no change to older releases)

**Upload queue bug fixes**
- Fixed page freeze (Firefox "Script terminated by timeout") caused by Preact diffing 15 000+ UploadLog rows on every queue update; upload history now renders at most 200 rows (all entries still counted for summary stats)
- Fixed upload history panel popping in and out during active uploads; the panel no longer hides after initial load
- Fixed re-dragging a previously cancelled folder showing files as "paused"; cancel now deletes the IndexedDB resume record
- Fixed race condition where cancelling a batch during the resume-record lookup could set cancelled items back to "paused"

## [1.13.22] — 2026-06-03 — Remove redundant preview button from file row actions

- The filename is already clickable (accent colour, underline on hover) and opens
  the preview modal; the separate ⊙ button in the actions column did the same thing
- Removing it reduces the actions column from 5 buttons to 4

## [1.13.21] — 2026-06-03 — Fix preview modal layout jank with fixed-height content stage

- Preview content area now has a fixed height (`clamp(300px, 70vh, 700px)`) so the
  modal opens at full size immediately — no reflow as media loads
- Added `--surface-raised` background on the stage so the loading spinner and
  "can't preview" state appear in a clearly defined area
- Audio previews use a compact 140px stage instead of the full height; for files
  with a recognised audio extension the compact height is applied immediately
  (no intermediate expansion)
- Image and video `max-height` changed from `72vh` to `100%` — container is now
  the constraint
- PDF `height` changed from `70vh` to `100%`; text preview fills and scrolls
  within the container rather than relying on its own viewport-relative max-height

## [1.13.20] — 2026-06-03 — Parallelize DeleteObjectsCommand batches (3 concurrent)

- Both batch-delete (selected files) and folder-delete now send up to 3
  `DeleteObjectsCommand` requests concurrently instead of sequentially;
  each request still deletes up to 1000 objects (S3 API limit)
- For a 10,000-object delete this reduces round-trips from 10 serial requests
  to 4 parallel groups — roughly 3× faster at typical provider latencies
- Folder-delete uses per-batch `.catch()` so a single failing request does
  not abort the remaining batches; errors are still collected and reported

## [1.13.19] — 2026-06-03 — Batch rAF-aligned updateItem calls; add slow-mock latency option

- Extracted `createUpdateBatcher` (`src/lib/update-batcher.js`) — coalesces
  non-urgent progress patches into one `setItems` call per animation frame;
  urgent status transitions (done, error, paused, etc.) flush immediately and
  preserve any accumulated bytes for the same item
- All 14 status-change `updateItem` call sites in `UploadQueue.jsx` now pass
  `urgent = true`; the two high-frequency `updateProgress` calls remain
  non-urgent and are coalesced per frame
- Added 14 unit tests covering merge semantics, urgent/non-urgent paths, and
  the pending-bytes-preserved invariant (`test/update-batcher.test.js`)
- Added `MOCK_S3_LATENCY_MS` env var to `perf/mock-s3.mjs` for realistic
  benchmark conditions (e.g. `MOCK_S3_LATENCY_MS=20 npm run perftest`)
- `BatchSummary` self-time: 877ms → 724ms (−17%) at 1000 files, 0ms latency

## [1.13.18] — 2026-06-03 — Replace 8 filter/reduce passes in BatchSummary with a single loop

- Replaced 8 separate `filter`/`reduce` calls in `BatchSummary` (run on every
  `updateItem` call over all queued items) with a single `for...of` loop that
  computes all counts and collects only the small renderable arrays (errorItems,
  pausedItems, inFlightItems); `BatchSummary` self-time: 1143ms → 877ms (−23%)
  at 1000 files; browser idle time increased from 390ms to 716ms

## [1.13.17] — 2026-06-03 — Cache formatted timestamps in UploadLog and raise bench default to 1000 files

- Added module-level `Map` cache to `formatCompletedAt` in `UploadLog.jsx` so
  each timestamp is passed through `toLocaleString()` exactly once; subsequent
  renders and IndexedDB reloads are O(1) map lookups — reduced self-time from
  ~1378ms to ~90ms (−93%) at 1000 files
- Changed default `BENCH_FILES` from 200 to 1000 in `perf/bench-browser.mjs`

## [1.13.16] — 2026-06-03 — Throttle rAF animation loops to 15fps and skip when tab hidden

- Both animation loops in `UploadQueue.jsx` (BatchSummary bytes counter and
  per-item progress) now skip state updates when `document.visibilityState`
  is `'hidden'` and throttle to ~15fps (66ms gate) when visible; reduces
  animation overhead by ~75% during long uploads and to zero when tab is hidden

## [1.13.15] — 2026-06-03 — Use version string as build-id for deterministic builds

- `build-id` meta tag now contains the version string (e.g. `1.13.15`) instead
  of a build timestamp; repeated builds from the same source produce identical
  output, eliminating the dirty `dist/index.html` left behind by the pre-push hook

## [1.13.14] — 2026-06-03 — Debounce setLogKey to eliminate dominant CPU hotspot

- Debounced `onLogEntry` callback in `App.jsx` (fires at most every 500ms) to
  eliminate O(N²) `toLocaleString()` calls in `UploadLog`; wall-clock time for
  a 200-file upload dropped 30% (3862ms → 2705ms), `formatCompletedAt` CPU
  self-time dropped from ~24% to ~5%

## [1.13.13] — 2026-06-03 — Add performance benchmarking harness and unify build modes

- Added `npm run perftest` — full browser benchmark using Playwright + CDP profiling
  against a local mock S3 server; saves `.cpuprofile` to `perf/output/`
- Added `npm run bench` — fast algorithmic microbenchmarks (no browser required)
- Unified build configuration in `build.mjs` with explicit `--mode=prod|dev|perf`;
  each mode determines destination directory, minification, source maps, and whether
  production invariants run
- Simplified `serve.mjs` to delegate build logic to `build.mjs --mode=dev`
- Perf builds write to `perf/index.html`; `dist/` is never touched by benchmarks
- Added `data-testid` attributes to upload queue file input and completion indicator

---

## [1.13.12] — 2026-06-03 — Add design-intent documentation for all components and libraries

- Added `docs/intent/` documentation set (baseline v1.11.3): architecture overview,
  data flow, storage model, design principles, and per-module intent for all
  `src/lib/` modules, `Browser.jsx`, and all other components

---

## [1.13.11] — 2026-06-03 — Fix file concurrency setting not taking effect mid-queue

- Changing the file concurrency setting while uploads are in progress had
  no effect because `queueRef.current.concurrency` was only updated in
  `enqueueUpload` (called when adding files). The Queue's `_drain()` kept
  reading the original value on every completion.
- Fix: re-read `loadFileConcurrency()` in `runUpload`'s `finally` block,
  which executes immediately before the Queue's own `.finally()` calls
  `_drain()` — so the new value is in place at exactly the right moment.

## [1.13.10] — 2026-06-03 — Add per-queue desktop notification mute toggle

- Add "Notifs on / Notifs off" toggle button to the batch summary header.
  Only shown when Notification permission has been granted. Takes effect
  immediately on the next completed upload — a ref is checked at fire time
  so toggling mid-queue requires no async coordination.
- State is queue-scoped (resets when the queue is cleared) and does not
  affect the notification permission grant itself.

## [1.13.9] — 2026-06-03 — Fix profile save capturing empty fields and clearing the form

- `handleSaveProfile` was reading from `credentials` state (only updated
  on Connect) instead of `liveFormData`. Result: saved profiles were empty
  and the form cleared immediately after saving because the key-prop change
  triggered a remount against the stale empty credentials.
- Fix: build the profile from `liveFormData`; sync `credentials` after
  saving so the remounted form retains the values the user entered.

## [1.13.8] — 2026-06-03 — Trim surrounding whitespace from pasted credential values

- Pasting a value with leading or trailing whitespace into any credential
  field (endpoint, bucket, key ID, secret key, region) now automatically
  strips the whitespace. Only intercepts pastes that actually contain
  surrounding whitespace — normal typing and clean pastes are unaffected.
  Handles partial-field paste (selection replaced) correctly via cursor
  position tracking.

## [1.13.7] — 2026-06-03 — Fix profile save button not enabling as form is filled

- "Save as profile…" was always disabled while typing because ProfilePicker
  checked App's `credentials` state, which only updates on Connect — not as
  the user types. Fix: CredentialForm fires `onFormChange` on every keystroke;
  App tracks `liveFormData` and passes it to ProfilePicker instead.

## [1.13.6] — 2026-06-03 — Fix Wasabi bare endpoint region auto-detection

- `s3.wasabisys.com` (no region segment) is Wasabi's documented legacy
  endpoint for us-east-1. `extractRegion` now returns `'us-east-1'` for
  this host instead of falling through to null and showing the manual
  region input.

## [1.13.5] — 2026-06-03 — Add serve link to file:// banner and fix banner link color

- Add a "Run `npm run serve` for a local server" link to the file://
  warning banner, pointing to the GitLab README setup section.
- Set `.banner a` color to `--accent` so links in banners are readable
  against both light and dark banner backgrounds.

## [1.13.4] — 2026-06-03 — Require valid fields before saving a profile

- Disable "Save as profile…" button unless endpoint is a valid URL,
  bucket is present (no spaces, ≤ 63 chars), and key ID is present
  (no spaces) — the minimum needed to make the profile useful.
- Add `canSaveProfile()` to credential-validation.js (pure, tested).
- Disabled button shows a tooltip explaining what is needed.
- Add 13 new tests for canSaveProfile covering presence, URL validity,
  bucket format, and key ID format.

## [1.13.3] — 2026-06-03 — Storage & Privacy viewer

- Add "Storage & Privacy" modal (footer link, always accessible regardless of
  session state) showing a live snapshot of every value the app stores.
- Six collapsible sections: Connection, Saved Profiles, Upload History,
  Incomplete Uploads, Settings, Runtime State — each with a scoped clear action.
- Secret key shown as presence indicator only ("Present (session only)" /
  "Not stored") — the value is never rendered.
- "Clear All App Data" removes every localStorage, sessionStorage, and IndexedDB
  entry the app has ever written, then reloads to a fresh state.
- New `wipeAllAppData()`, `resetSettings()`, `deleteAllProfiles()` in storage.js.
- New `loadAllResumeRecords()`, `clearAllResumeRecords()`, `deleteDatabase()`,
  `loadActiveUploads()`, `clearActiveUploads()` in indexeddb.js.
- Storage catalog documented in `docs/storage-catalog.md`; feature design in
  `docs/design-storage-viewer.md`.

## [1.13.2] — 2026-06-03 — Fix saved profile not populating form fields on load

- Fix: selecting a saved profile after disconnect left the credential form blank.
  Root cause: `credentials` state was initialized before `selectedProfileId`, so
  the initializer had no profile to draw from. Fix: declare `selectedProfileId`
  first, then seed `credentials` from the matched profile when one is restored.
- Mount `useEffect` now uses profile data as the base for auto-connect, matching
  the same lookup order as the initializer.

## [1.13.1] — 2026-06-03 — Credential field validation and storage write-boundary enforcement (BUG-016)

- Add `repairStorageInvariants()`: runs on every mount before migration; clears
  `s3b_provider` if it contains whitespace or exceeds 20 chars; repairs stored
  profiles with corrupted provider field. Idempotent no-op once data is clean.
- `loadCredentials()`: sanitize provider on read — return null for any value that
  fails the identifier check, so corrupted data never enters app state
- `saveCredentials()`: sanitize provider on write — write `''` if the value is
  not a valid short identifier, so corruption cannot be re-persisted
- `readUrlParams()`: validate provider hash param before accepting — ignore any
  value containing whitespace or exceeding 20 chars
- `CredentialForm`: inline validation errors block submit when key ID, secret key,
  bucket, or region contain whitespace; warn when bucket exceeds 63 characters
- Extract `credentialErrors()` to `src/lib/credential-validation.js` (pure, tested)
- Add 27 new tests across storage, url-params, and credential-validation suites

## [1.13.0] — 2026-06-02 — Multi-profile credential management

- Add named profile storage: save N connection profiles (endpoint, bucket, key ID,
  provider) to localStorage; secret key is never stored
- Profile picker on connect screen: select a saved profile to pre-fill the form
- "Save as profile" explicit action with user-defined display name
- Delete profile from picker
- Silent migration: existing credentials become a named default profile on first load
- Current profile name shown in connected sidebar
- Storage layer: versioned envelope (`{ version: 1, profiles: [] }`), upsert primitive,
  tolerant loading (unknown fields preserved for forward compatibility)
- Profile keys stored outside `LS_KEYS` so `clearCredentials()` does not wipe them
  on disconnect

## [1.12.24] — 2026-06-02 — Make background update check toggleable in settings

- Add `loadUpdateCheckEnabled` / `saveUpdateCheckEnabled` to `storage.js`
- `UpdateBanner` accepts `enabled` prop; polling starts/stops reactively via `useEffect` dependency
- `SettingsPanel` exposes a "Background update checks" checkbox with immediate effect (no Save needed)
- Defaults to enabled — no behaviour change for existing users

## [1.12.23] — 2026-06-02 — Add live instance link and canonical repo note to README

- Add "Try it live" link to bucketer.hidayahtech.net and canonical GitLab repo reference below the badges

## [1.12.22] — 2026-06-02 — Add About modal and expand README intro

- Add `AboutModal` component with five-pitch product overview and personal author note
- About modal accessible from footer "About" link and splash screen "Learn more →"
- Splash screen "About Bucketer" section replaced with full narrative description
- README intro rebuilt: five-pitch marketing section, narrative, author note with Palestine solidarity statement
- Save prose narrative to `docs/narrative-description.md` for reuse elsewhere

## [1.12.21] — 2026-06-02 — Expand app title to full descriptive name

- Set `appTitle` constant in `build.mjs` as single source for `<title>`, `og:title`, and `twitter:title`
- Title is now "Bucketer — In-Browser S3-Compatible Bucket Manager" across all three tags

## [1.12.20] — 2026-06-02 — Add Open Graph meta tags and OG preview image

- Add `og:title`, `og:description`, `og:image`, `og:url`, and Twitter Card meta tags to `src/index.html`
- Add `src/assets/og-image.png` (1200×630, optimized with oxipng) for link preview cards
- Update `build.mjs` to copy `og-image.png` to `dist/` on every build

## [1.12.19] — 2026-06-02 — Inline header logo as component

- Convert header logo from static `<img>` to inline Preact component
- Bump logo size to 3rem for better visibility

## [1.12.18] — 2026-06-01 — Update footer with Bucketer repo link

- Footer now reads "Bucketer — Copyright © 2026 HidayahTech, LLC"
- "Bucketer" links to the canonical GitLab repo so visitors can find the source

## [1.12.17] — 2026-06-01 — Fix version tag push timing

- Fix pre-push hook so version tags are pushed immediately rather than one commit late
- Hook now explicitly pushes the new tag itself instead of relying on push.followTags
- Tag-only recursive pushes skip the build/test cycle to avoid redundant work

## [1.12.16] — 2026-06-01 — Upstream release check in changelog

- Add "Check for upstream release" button to the changelog modal
- Fetches the latest GitLab release via API and displays the release badge alongside a status line (up to date / update available with link)
- Result is cached for the duration of the tab session

## [1.12.15] — 2026-06-01 — README badges

- Add pipeline status, latest release, and AGPL v3 license badges to README

## [1.12.14] — 2026-06-01 — CI release job

- Added `scripts/release.mjs` — uploads `dist/index.html` to the Package Registry and creates a GitLab Release with CHANGELOG description and asset link
- `.gitlab-ci.yml` now has two stages: `test` and `release`
- Release job runs only on version tags (`v*.*.*`), depends on the test job, uses `CI_JOB_TOKEN` (no PAT needed)
- Test job passes `dist/index.html` as an artifact to the release job

## [1.12.13] — 2026-06-01 — Auto-tag on push

- Pre-push hook now runs `npm run build` before `npm test` (full local validation)
- Pre-push hook auto-creates an annotated version tag if one does not exist for the current `package.json` version
- `push.followTags true` configured by `npm install` via the `prepare` script — tags travel with every push automatically
- CLAUDE.md updated to document the tagging guarantee

## [1.12.12] — 2026-06-01 — Build before test in GitLab CI

- GitLab CI now runs `npm run build` before `npm test`
- CI validates the build from source in a clean environment, then tests its own output rather than the committed dist file

## [1.12.11] — 2026-06-01 — Link copyright footer to HidayahTech website

- Copyright notice in the app footer now links to `https://hidayahtech.com`
- Link inherits the muted footer color; accent color on hover

## [1.12.10] — 2026-06-01 — Add copyright footer to app UI

- Added a footer bar at the bottom of the app displaying "Copyright © 2026 HidayahTech, LLC"
- Styled with `--text-muted` and a top border; adapts to dark mode automatically

## [1.12.9] — 2026-06-01 — Add copyright notices

- Added `Copyright (C) 2026 HidayahTech, LLC` to the top of all 24 source files (`src/**/*.js`, `src/**/*.jsx`)
- `build.mjs` injects the notice into the generated `src/lib/changelog.js` so it survives rebuilds
- Added copyright line to top of `LICENSE` file
- Added License section to `README.md` with copyright and AGPL-3.0 reference

## [1.12.8] — 2026-06-01 — Extract preparePutBody and add BUG-003 tests

- Extracted `preparePutBody(file)` from `UploadQueue.jsx` into `src/lib/upload-queue.js` (exported)
- `uploadSmall` now calls `preparePutBody(file)` instead of inlining the conversion
- BUG-003 regression tests added to `test/calc-part-size.test.js`: returns Uint8Array, never Blob, content preserved, empty file produces empty array
- Added **Coverage:** line for BUG-003 in `BUG-LOG.md`
- Test count: 272 → 276

## [1.12.7] — 2026-06-01 — Document test suite in CLAUDE.md and update BUG-LOG

- Added "Test Suite" section to `CLAUDE.md`: lists all 14 test files with their scope, explains the two-layer structure (unit vs build-output), and documents how to add new tests
- Updated `BUG-LOG.md`: added **Coverage:** lines to BUG-001, BUG-002, BUG-007, BUG-008, BUG-012, BUG-013, BUG-015 linking each to its implementing test file and suite

## [1.12.6] — 2026-06-01 — Fill remaining test gaps

- `mimeType()` tests added to `test/media.test.js`: 11 tests covering MIME type lookup, case-insensitivity, unknown/no-extension returns null, nested path handling
- Upload log tests added to `test/indexeddb-storage.test.js`: `saveUploadLogEntry`, `loadUploadLog` (newest-first ordering, field preservation), `clearUploadLog`
- Test count: 256 → 272

## [1.12.5] — 2026-06-01 — Extract corsJson and buildFileIdentityWithHash; add tests

- Extracted `corsJson(origin)` from `SetupGuide.jsx` into `src/lib/cors-config.js` (exported)
- New `test/cors-config.test.js`: 11 tests — structure, AllowedMethods (BUG-012), AllowedHeaders (SDK headers must be explicit), ExposeHeaders
- Extracted `buildFileIdentityWithHash(file)` into `src/lib/indexeddb.js` (exported); `UploadQueue.jsx` now calls it instead of inlining the three-line pattern
- BUG-008 regression tests added to `test/indexeddb-storage.test.js`: contentHash present, deterministic, content-sensitive
- The SDK headers `amz-sdk-invocation-id` and `amz-sdk-request` must appear explicitly — the `x-amz-*` wildcard does not cover them

## [1.12.4] — 2026-06-01 — Extract collectParts and add BUG-007 tests

- Extracted `collectParts(client, {bucket, key, uploadId})` from `UploadQueue.jsx` into `src/lib/upload-queue.js` (exported)
- `ListPartsCommand` import moved from the component to the lib module
- New `test/collect-parts.test.js`: 7 tests using a mock S3 client
- BUG-007 regression tests: two-page and three-page pagination, stops on `IsTruncated=false`, handles missing `Parts` field, preserves ETag through pagination

## [1.12.3] — 2026-06-01 — Add s3-client.js tests

- New `test/s3-client.test.js`: 12 tests for `createS3Client` region resolution and `forcePathStyle`
- Region priority: `regionOverride` > `extractRegion()` > `us-east-1` fallback; all three tiers tested
- R2 region is always `auto`; B2 and AWS extract from endpoint subdomain
- `forcePathStyle` true for B2 and MinIO; false for R2, AWS, generic

## [1.12.2] — 2026-06-01 — Add file-entries.js tests

- New `test/file-entries.test.js`: 10 tests for `collectFileEntries` using a pure JS FileSystemEntry mock
- Flat list, nested folder traversal, mixed root entries, and correct relative path construction
- Pagination invariant: folders with 150 and 250 files (simulated with batches of 100) must collect all entries — not just the first 100
- Error resilience: unreadable file entries are silently skipped without throwing

## [1.12.1] — 2026-06-01 — Add storage.js tests

- New `test/storage.test.js`: 23 tests covering the full credential and settings persistence layer
- Security invariant: `secretKey` must go to `sessionStorage`, not `localStorage`; asserted at the storage-value level
- Credential round-trip: all fields saved and loaded correctly; `provider` returns `null` (not empty string) when absent
- `clearCredentials` wipes both stores; `clearCapabilities` resets to defaults
- Settings round-trips for all settings functions: maxKeys, partConcurrency, partSizeMB, fileConcurrency
- `listingCacheTTL` edge case: `0` (disable cache) must not be treated as falsy — checked explicitly
- `loadCapabilities` returns defaults when storage is empty or contains corrupted JSON

## [1.12.0] — 2026-06-01 — IndexedDB resume record and file hash tests

- Added `fake-indexeddb` as devDependency to provide an in-memory IndexedDB in Node
- New `test/indexeddb-storage.test.js`: 11 tests covering `saveResumeRecord`, `loadResumeRecord`, `deleteResumeRecord`, and `computeFileHash`
- Resume record tests: round-trip fidelity, null return for missing key, overwrite at same key, independent keys
- Delete tests: removal confirmed, no-op delete resolves cleanly, sibling keys are preserved
- `computeFileHash` tests: determinism, content sensitivity, and the partial-hash invariant (only head+tail 64 KB are hashed — two files with identical endpoints but different middle produce the same hash)

## [1.11.9] — 2026-06-01 — Extract calcPartSize and add tests

- Moved `calcPartSize` from `UploadQueue.jsx` into `src/lib/upload-queue.js` (exported) so it can be tested without loading JSX
- New `test/calc-part-size.test.js`: 11 tests covering the 5 MB floor, 10,000-part ceiling, preferred size override, and falsy preferred values
- Also fixed `test/build.test.js` to operate on the HTML frame and JS bundle separately — whole-file string matching produced false positives when changelog text contained tag-like strings as data

## [1.11.8] — 2026-06-01 — Add build output structural tests

- New `test/build.test.js`: 14 assertions on `dist/index.html` verifying production build invariants
- BUG-001 regression: placeholder must not survive into dist; output must be a valid HTML document
- BUG-002 regression: Preact JSX transform must be active; no React runtime artifacts in output
- BUG-012 regression: CORS template must include DELETE in AllowedMethods
- Version consistency: app-version meta tag must match package.json version
- Single-bundle assertions: HTML frame has no injected tags before the bundle; no external script or stylesheet references

## [1.11.7] — 2026-06-01 — Add indexeddb pure-function tests

- New `test/indexeddb-pure.test.js`: 18 tests covering pure functions and localStorage-based tab conflict detection
- BUG-015 regression tests: `uploadExpiryWarningMs('b2')` must return `null`; R2 and generic must return 7 days
- `buildFileIdentity` and `fileIdentityMatches`: identity construction and all three mismatch cases
- Tab conflict detection: this-tab vs other-tab discrimination, inactive cleanup, multi-key independence, other-tab entry not removed by this tab's `markUploadInactive`

## [1.11.6] — 2026-06-01 — Add url-params test suite

- New `test/url-params.test.js`: 19 tests covering `buildShareUrl`, `readUrlParams`, `hasUrlParams`, and `pushPrefixHistory`
- BUG-013 regression test: params must live in the hash fragment, never the query string
- Credential exclusion test: `keyId` and `secretKey` must never appear in share URLs
- `pushPrefixHistory` tests: hash vs query string, pushState vs replaceState, param preservation, root navigation removes prefix key

## [1.11.5] — 2026-06-01 — Improve test suite quality

- Removed redundant lookup-table assertions from media.test.js; kept one representative per category plus tests that exercise actual logic (case-insensitivity, path handling, charset stripping)
- Added explicit HTML/JS security invariant tests to mediaKind and mimeKind (these kinds must resolve to 'text', never a rendered type)
- Added hostname false-positive tests to detectProvider: provider domain in a URL path or as a hostname suffix must not match
- Added MinIO and DO Spaces to defaultMaxKeys coverage
- Added Code-vs-name precedence test to parseS3Error
- Removed misleading BUG-007 comment from leafName tests
- Removed "all tasks eventually complete" from UploadQueue tests (no specific invariant)
- Test count: 133 → 117 (16 removed were duplicate code-path assertions)

## [1.11.4] — 2026-06-01 — Apply intent comments to all source files

- Added WHY-focused comments to all JS/JSX source files documenting design intent, spec references, and non-obvious invariants
- Covers all 9 lib/ modules and all 14 components including Browser.jsx and UploadQueue.jsx
- Key invariants documented: resume record saved before first part upload, text preview forces text/plain for security, listing cache invalidated on every mutation, rename uses copy-before-delete, dragCounter debounce for nested drag events

## [1.11.3] — 2026-06-01 — Anchor provider detection to hostname

- Provider detection now parses the endpoint URL and tests patterns against the hostname only, preventing false matches on paths or query strings
- Detection regexes anchored with `$` to prevent suffix-based misdetection

## [1.11.2] — 2026-06-01 — Document update poller in README

- Expanded security model section to explicitly state the update poll targets the app's own URL only, never a third-party host, and stops once a new build is detected

## [1.11.1] — 2026-06-01 — Sandbox PDF preview iframe

- Added `sandbox=""` to the PDF preview `<iframe>` — disables scripts, forms, popups, same-origin access, and top navigation; native PDF rendering is unaffected

## [1.11.0] — 2026-06-01 — SVG favicon, drop favicon.ico

- Favicon is now an inline SVG data URL — the same SVG already imported for the app logo is reused, adding zero bytes to the bundle
- `dist/favicon.ico` removed from the repo; ImageMagick build dependency dropped
- `<link rel="icon">` in the HTML shell carries a placeholder `href="data:image/svg+xml,"` to suppress the browser's default `/favicon.ico` auto-request before JS runs
- JS overwrites the placeholder with the real logo URL at module init; null-guarded to prevent a crash if the element is ever absent
- Updated README: `dist/favicon.ico` is no longer committed

## [1.10.9] — 2026-06-01 — Tighten Caddy CSP connect-src

- Caddy deployment example now uses the same scoped `connect-src` provider list as the nginx example, replacing the permissive `connect-src https:` (any HTTPS host)

## [1.10.8] — 2026-06-01 — Add security model section to README

- Added "Security model" section to README covering trust boundaries, credential storage, and the role of `connect-src` CSP as a mitigation against dependency exfiltration

## [1.10.7] — 2026-06-01 — Move internal planning docs to docs/

- Moved `IMPROVEMENT-PLAN.md`, `SPEC-DRIFT.md`, `QUESTIONS.md`, `TODO.md`, and `s3-browser-spec-v0.15.md` from the repo root into `docs/`

## [1.10.6] — 2026-06-01 — Drop full fetch from update checker

- Update checker no longer pre-fetches the full page when a new build is detected
- `app-version` is now extracted from the same 512-byte range fetch as `build-id` (both are within the range boundary guaranteed by the build invariant)
- Polling stops as soon as a different build-id is confirmed; the user decides when to reload

## [1.10.5] — 2026-06-01 — Unified changelog pipeline

- `CHANGELOG.md` is now the single source of truth for version history — `src/lib/changelog.js` is generated by `build.mjs` on every build and must not be edited directly
- Changelog headings now carry a title field: `## [version] — date — Title`
- Build fails if `package.json` version does not match the top `CHANGELOG.md` entry
- Added missing v1.10.1 entry to `CHANGELOG.md`

## [1.10.4] — 2026-06-01 — AGPL-3.0 license

- Added LICENSE file: GNU Affero General Public License v3.0 (AGPL-3.0)

## [1.10.3] — 2026-06-01 — README correction

- Fixed README: `dist/index.html` and `dist/favicon.ico` are committed to the repo (not gitignored) — updated docs to reflect this and explain the rationale (auditability)

## [1.10.2] — 2026-05-31 — Developer tooling cleanup

- Moved `@anthropic-ai/claude-code` out of project dependencies into a gitignored `.tools/` directory — it no longer appears in `package.json` or `package-lock.json`
- Added `.tools/` to `.gitignore`
- Updated `CLAUDE.md` with Claude Code setup instructions and corrected the workflow note about the package

## [1.10.1] — 2026-05-28 — Spec drift documentation

- Added `SPEC-DRIFT.md` — documents all implementation drift from spec v0.15, including features implemented beyond original scope

## [1.10.0] — 2026-05-28 — Smarter update check

- Update check now uses a HEAD request as a fast first step — if ETag/Last-Modified headers match, no body is fetched at all
- Falls back to a 512-byte Range request to compare build IDs when HEAD is inconclusive, instead of fetching the full page every poll
- Once a real update is confirmed, fetches the full page with default cache mode so the browser can cache it for the user's subsequent reload
- Update banner now shows the specific version number: "Version 1.10.0 is available."

## [1.9.0] — 2026-05-28 — Build invariants and app-version metadata

- App version is now embedded in the built HTML as a `<meta name="app-version">` tag, available to the update checker
- Build script enforces a build invariants check: both `build-id` and `app-version` meta tags must fall within the first 512 bytes of the output, matching the update checker's range fetch boundary
- Build fails loudly with a clear message if a structural change would push metadata past the byte limit

## [1.8.0] — 2026-05-28 — Listing cache and refresh button

- Folder listings are cached in memory to avoid redundant network calls when revisiting folders
- Cache TTL is configurable in Settings: Off, 30 s, 2 min (default), or 10 min
- Mutations (delete, rename, create folder, upload) always invalidate the cache for the affected folder
- Refresh button (↺) in the browser toolbar forces a fresh listing regardless of cache state
- Cache is session-scoped (in-memory only) and resets on reconnect — no stale data across sessions

## [1.7.0] — 2026-05-28 — Dark mode

- Full dark mode support via `prefers-color-scheme: dark` — no manual toggle needed
- All UI surfaces, modals, tables, and status indicators adapt automatically to the system theme

## [1.6.0] — 2026-05-28 — Drag-and-drop upload

- Files and folders can now be dropped directly onto the file browser to queue them for upload
- Visual drop target overlay appears while dragging over the browser area
- Folder drops preserve directory structure (same as the upload queue's folder picker)
- Dropped files are queued into the existing upload queue targeting the current folder

## [1.5.0] — 2026-05-28 — File properties panel

- Properties button (ℹ) on each file row opens a panel showing HeadObject metadata
- Displays Content-Type, file size, last modified date, ETag, storage class, version ID, and any custom x-amz-meta-* headers

## [1.4.0] — 2026-05-28 — Rename files

- Rename button (✎) on each file row activates an inline edit field
- Confirm with Enter or the ✓ button; cancel with Escape or ✕
- Validates that the new name is non-empty, contains no slashes, and is not already taken
- Implemented as a server-side copy + delete to preserve all object metadata

## [1.3.0] — 2026-05-28 — Multi-select and batch operations

- Checkboxes on file rows and a select-all header checkbox for bulk selection
- Batch delete: confirm and delete all selected files in one operation
- Batch copy links: generate presigned URLs for all selected files (one per line) with the same duration picker as single-file copy
- Selection is cleared automatically on folder navigation

## [1.2.0] — 2026-05-28 — Create folder

- New folder button in the browser toolbar creates a folder at the current prefix
- Validates the name (no slashes, no duplicates) before creating
- Folder appears immediately in the listing without a full reload

## [1.1.0] — 2026-05-28 — Filter and search

- Filter bar above the file table to search files and folders by name in real time
- Shows a match count (X of Y) when a filter is active
- Filter resets automatically when navigating into a different folder
- Preview navigation respects the active filter so arrow keys stay within results

## [1.0.0] — 2026-05-28 — Initial release

- Object browser with folder navigation, sorting by name/size/date, and paginated listing
- File preview for images, audio, video, PDF, and plain text (100 KB cap)
- File upload with queue management, per-file progress, and editable destination folder
- Download files via presigned S3 URLs
- Copy shareable link with configurable expiry: 1 hr / 24 hr / 7 days / custom duration
- Delete individual files and folders with progress reporting
- Support for AWS S3, Backblaze B2, Cloudflare R2, and other S3-compatible providers
- Credentials stored locally in browser (IndexedDB) — never sent to any server
- Permission capability detection for list, download, upload, and delete operations
- Shareable connection URL (endpoint + bucket, no credentials)
