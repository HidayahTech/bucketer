// Copyright (C) 2026 HidayahTech, LLC
// @generated — do not edit directly. Source of truth: CHANGELOG.md (parsed by build.mjs).

export const CURRENT_VERSION = '1.70.5';

export const CHANGELOG = [
  {
    "version": "1.70.5",
    "date": "2026-12-25",
    "title": "A file brought back while \"Purge all\" is running is no longer deleted with the rest",
    "changes": [
      {
        "para": "If someone brought a deleted file back, from another tab, app or computer, while \"Purge all\" was running in the same folder, that file could still be deleted for good. \"Purge all\" first listed the whole folder and only then deleted, so it went by a list that could be seconds old, or more than a minute old in a folder with a hundred thousand versions. Every earlier release did this."
      },
      {
        "para": "It now deletes each page of versions (1,000 on most providers) as soon as it has listed it, so the time in which a file could be caught is about as long as one request, however large the folder is. It can't be closed completely: storage providers have no \"delete only if this is still an old version\". So it is still best not to bring files back in a folder while it is being purged. A single file with more versions than one page holds is listed whole first, and takes longer (BUG-092)."
      },
      {
        "para": "If the connection drops partway, \"Purge all\" now says that it stopped before the end, and the panel lists what is left. What it had deleted up to then is gone, as you asked."
      }
    ]
  },
  {
    "version": "1.70.4",
    "date": "2026-12-25",
    "title": "\"Purge all\" never deletes a file you have just brought back",
    "changes": [
      {
        "para": "Use this version instead of 1.70.3. If you brought a deleted file back with Undelete in the Hidden versions panel and then pressed \"Purge all\", the file you had just saved was deleted for good. The panel still listed its content as an old version, although it was the current one again, and \"Purge all\" went by that list. The same happened when the file was brought back in another tab after the panel had loaded. Every release up to 1.70.3 did this, and the 1.70.3 confirmation suggested doing it in just that order."
      },
      {
        "para": "\"Purge all\" now lists the folder again at the moment you confirm, and deletes only what is an old version or a deleted file at that moment. A file that changed after the panel was loaded is left alone, and the panel names it. After an Undelete the panel also loads its list again, so it no longer offers to delete the file you brought back. This cannot restore a file already lost this way (BUG-090)."
      },
      {
        "para": "Also in \"Purge all\": when the connection drops, the message now says how many versions could not be deleted (up to 1,000 were counted as one) and the list shows what is really left; and pressing Escape or clicking beside the confirmation no longer hides a purge that is still running. The confirmation is also plainer about what goes: the earlier copies kept when files were changed, and every file that was deleted."
      }
    ]
  },
  {
    "version": "1.70.3",
    "date": "2026-12-25",
    "title": "\"Purge all\" in a folder no longer deletes old versions elsewhere in the bucket",
    "changes": [
      {
        "para": "Please update before using \"Purge all\" again. In the Hidden versions panel, \"Purge all\" used inside a folder could permanently delete old versions and deleted files outside that folder. It happened when the folder, with everything under it, held more than one page of versions (1,000 on most providers, current files included) and you had not first loaded them all. Bucketer asked for the first page of that folder, but asked for the following pages without naming the folder, so it was given, and deleted, the old versions of everything that comes after that folder in the bucket's alphabetical order. Files you could still see kept their current version. A file you had deleted, but could still have brought back, was removed for good. Every release from v1.16.0 (8 June 2026) to v1.70.2 did this."
      },
      {
        "para": "Every page now names the folder, and as a second check Bucketer leaves alone anything outside the folder, whatever the storage provider answers. This update cannot bring back what was already deleted: if you used \"Purge all\" inside a large folder, check the rest of that bucket against any other copy you have. Not affected: buckets without old versions, Cloudflare R2, \"Purge all\" at the top of the bucket (where the whole bucket is what you asked for), and keys limited to that folder, which the provider refuses to let list anything else (BUG-088)."
      },
      {
        "para": "The \"Purge all\" confirmation said the opposite of what happens to deleted files. It said purging \"will undelete\" them and that they would reappear in the listing. In fact \"Purge all\" deletes them for good, together with every old version, in any folder and at the top of the bucket. The confirmation now names the bucket and the folder, says that old versions and deleted files are permanently deleted and that this can't be undone, and points to a file's own Undelete button for bringing it back (BUG-089)."
      }
    ]
  },
  {
    "version": "1.70.2",
    "date": "2026-12-05",
    "title": "Every Delete button in Storage & Privacy fits, and the text breaks between words",
    "changes": [
      {
        "para": "Three small fixes to the \"Browser storage use\" section of Storage & Privacy. On an ordinary laptop screen the list of ZIP copies was wider than the window, so each Delete button showed only as \"De\" until you scrolled sideways; it now fits, on a phone too, with the long internal file name wrapping instead. The table above it no longer breaks words in the middle (\"r/emoved\", \"minu/tes\"). And deleting a ZIP copy that was already gone (another tab or Bucketer's own clean-up removed it first) no longer says the copy is in use in another tab: it simply leaves the list. Separately, a part of Amazon's storage library moves to its newest release, which drops an XML reader with two published slow-down flaws; Bucketer in the browser never used that reader (it reads storage replies with the browser's own), so this clears the security check rather than changing what you get."
      }
    ]
  },
  {
    "version": "1.70.1",
    "date": "2026-12-04",
    "title": "Deleting a ZIP copy never cuts off a save still in progress",
    "changes": [
      {
        "para": "Fixes to the new \"Browser storage use\" section, found in review before it reached the live site. A ZIP sent to your Downloads folder less than a day ago may still be saving, and in Chrome and Edge deleting its copy then stopped the save. Such a copy now asks first, saying so, and \"Delete all ZIP copies\" leaves it; it still goes by itself a day after saving. A copy the browser refuses to delete (for example because a download in another tab has it open) now says so instead of doing nothing. Each copy is listed by its ZIP file name, with its folder underneath; its state reads \"Sent to Downloads\", since Bucketer only knows it handed the file over; and the state no longer breaks in the middle of a word."
      }
    ]
  },
  {
    "version": "1.70.0",
    "date": "2026-12-04",
    "title": "ZIP downloads no longer fill your disk, and Storage & Privacy shows what Bucketer stores",
    "changes": [
      {
        "para": "Every ZIP download is built in the browser's own storage first, then saved to your Downloads folder. The copy left in the browser was never removed unless you pressed Discard on that download, so each ZIP took up its full size twice, and the browser's settings did not always show it: on one computer six old copies held 349 GiB. Bucketer now removes a saved copy by itself a day after it was saved, and removes any copy whose download record is gone, each time it opens. Storage & Privacy has a new first section, \"Browser storage use\": how much the browser counts for Bucketer, what takes it (ZIP copies, half-written pieces, connections and settings, download and move records, upload history, saved duplicate scans), and every ZIP copy with its folder, size, date and whether it was saved. Each copy has a Delete button, and \"Delete all ZIP copies\" removes them all at once while keeping your saved connections, settings and upload records. Saved duplicate scans can be cleared there too (BUG-085)."
      }
    ]
  },
  {
    "version": "1.69.0",
    "date": "2026-10-17",
    "title": "What's new shows what changed, and the page is lighter",
    "changes": [
      {
        "para": "The \"What's new\" window now shows what each release changed. Since v1.45.0 every release here has been written as a paragraph, and the window only showed bullet lists, so for the last 51 releases it showed a version, a date and a title, with nothing underneath. It now shows the paragraphs too. It also lists only the 10 newest releases, and a \"Full changelog on GitLab\" link at the end opens the complete history. The whole history was about a seventh of the page Bucketer downloads; the page is now about 100 KB smaller (about 36 KB smaller as sent over the network)."
      }
    ]
  },
  {
    "version": "1.68.2",
    "date": "2026-10-17",
    "title": "A test that counted the upload log as files",
    "changes": [
      {
        "para": "No change to the app. The test that checks sorting by Name counted the rows of the file list, and it also picked up the rows of the upload log under Activity, which use the same table layout. On GitLab's phone-sized Safari-engine runs the log had filled in by the time the test looked, so it saw three extra blank rows and failed, although the files were in the right order. It now counts only file-list rows."
      }
    ]
  },
  {
    "version": "1.68.1",
    "date": "2026-10-17",
    "title": "The connect screen has no save step",
    "changes": [
      {
        "para": "The connect screen lost its \"Save current as a bucket…\" button, which read \"Update this bucket…\" once you picked a bucket. Since v1.66.0 every bucket you connect to is remembered on this device without asking, so the button looked like a step you had to take before connecting, and \"Update this bucket…\" did not say what it would update. To give a bucket your own name, open the menu while connected and use the button under \"Accounts & buckets\", as before. Nothing about what is remembered has changed: storage address, bucket, key ID and folder, never the secret. This finishes the layout regroup picked in the 2026-10-16 design review."
      }
    ]
  },
  {
    "version": "1.68.0",
    "date": "2026-10-17",
    "title": "One menu per row, a selection bar that stays, downloads in one click",
    "changes": [
      {
        "para": "The second half of the layout regroup picked in the 2026-10-16 design review (\"layout A\"). One menu per row: each file and folder row carried four to six unlabelled icon buttons, which wrapped onto two or three lines on tablets and phones. A row now has one Download button and a \"⋯\" menu that names every other action in words: Copy share link, Properties, Rename, Move to… and Delete… for a file; Download as ZIP, Rename, Move to… and Delete folder… for a folder. Near the bottom of the screen the menu opens upward, so Delete is never below the fold; on phones it opens as a sheet at the bottom of the screen, with a Cancel button. The selection bar stays in view: on wider screens, after you tick files and scroll down a long folder, Copy, Move and Delete for the selection stay at the top of the screen instead of scrolling away. When a filter hides some of what you ticked, the bar says how many (\"· 2 not shown by the filter\"). Downloads in one click: downloading one ticked file now just downloads it, and two or more ticked files totalling 64 MiB or less download at once as a single ZIP, with progress under Activity. Folders and bigger selections still open the download panel, which counts them first; so does any browser that cannot build a ZIP (Safari). Delete says what it reaches: the confirmation names the bucket, its storage address and the folder it is in, and its button says how many files (\"Delete 3 files\"). The filter says what it searched: it is labelled \"Filter loaded items\", its count reads, say, \"12 of 1000 loaded · more available\" when the folder has more than was loaded, and a filter with no match says it only looked at the loaded items. Your buckets: the sidebar now opens every account when you have eight buckets or fewer (it showed only the active one); a collapsed account says how many buckets it holds; \"+ bucket\" is now \"Add bucket for this key\", with a larger button; account names wrap instead of cutting off the end of the key; and the secret's note reads \"Your secret is kept only until you close this tab. It is never saved.\" Next: the connect screen loses its \"Save current as a bucket…\" button, since every bucket you connect to is remembered (v1.68.1)."
      }
    ]
  }
];
