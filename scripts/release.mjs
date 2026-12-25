// Copyright (C) 2026 HidayahTech, LLC
// CI release script — publishes the version in package.json: uploads dist/index.html to the
// Package Registry, then creates the GitLab Release (CHANGELOG description) and its tag at this
// commit. Does nothing when that version already has a release. Runs in main's CI release job;
// requires CI_COMMIT_SHA, CI_JOB_TOKEN, CI_PROJECT_ID and CI_API_V4_URL (all predefined).

import { readFileSync } from 'fs';
import { releaseNotes } from './changelog-release.mjs';

const SHA = process.env.CI_COMMIT_SHA;
const TOKEN = process.env.CI_JOB_TOKEN;
const PROJECT = process.env.CI_PROJECT_ID;
const API_V4 = process.env.CI_API_V4_URL;

for (const [name, val] of Object.entries({
  CI_COMMIT_SHA: SHA,
  CI_JOB_TOKEN: TOKEN,
  CI_PROJECT_ID: PROJECT,
  CI_API_V4_URL: API_V4,
})) {
  if (!val) {
    console.error(`Missing required variable: ${name}`);
    process.exit(1);
  }
}

const VERSION = JSON.parse(readFileSync('package.json', 'utf8')).version;
const TAG = `v${VERSION}`;
const FILENAME = `bucketer-${TAG}.html`;
const INTEGRITY_FILENAME = `bucketer-${TAG}.integrity.json`;
const PROJECT_URL = `${API_V4}/projects/${PROJECT}`;
const PKG_BASE = `${PROJECT_URL}/packages/generic/bucketer/${VERSION}`;
const PKG_URL = `${PKG_BASE}/${FILENAME}`;
const INTEGRITY_URL = `${PKG_BASE}/${INTEGRITY_FILENAME}`;

async function httpRequest(method, url, body, headers) {
  const res = await fetch(url, { method, body, headers: { 'JOB-TOKEN': TOKEN, ...headers } });
  return { status: res.status, body: await res.text() };
}

// 200 → the response, 404 → null; anything else stops the job, so a doubt never publishes.
async function exists(what, url) {
  const res = await httpRequest('GET', url);
  if (res.status === 200) return res;
  if (res.status === 404) return null;
  console.error(`Could not check for ${what} — HTTP ${res.status}`);
  console.error(res.body.slice(0, 400));
  process.exit(1);
}

if (await exists(`release ${TAG}`, `${PROJECT_URL}/releases/${TAG}`)) {
  console.log(`Release ${TAG} already exists; nothing to publish.`);
  process.exit(0);
}
const tag = await exists(`tag ${TAG}`, `${PROJECT_URL}/repository/tags/${TAG}`);
if (tag && JSON.parse(tag.body).commit.id !== SHA) {
  console.error(`Tag ${TAG} already exists on another commit; a release here would not match its source.`);
  process.exit(1);
}

// This version's CHANGELOG title and body
const notes = releaseNotes(readFileSync('CHANGELOG.md', 'utf8'), VERSION);
const releaseName = notes ? `${TAG} — ${notes.title}` : TAG;
const description = notes?.description ?? '';

// Upload dist/index.html to the Generic Package Registry
console.log(`Uploading ${FILENAME}...`);
const fileBuffer = readFileSync('dist/index.html');
const upload = await httpRequest('PUT', PKG_URL, fileBuffer, {
  'Content-Type': 'application/octet-stream',
});
if (upload.status !== 200 && upload.status !== 201) {
  console.error(`Upload failed — HTTP ${upload.status}`);
  console.error(upload.body.slice(0, 400));
  process.exit(1);
}
console.log(`Uploaded — HTTP ${upload.status}`);

// Upload integrity manifest. Sibling to the HTML artifact; consumed by the
// in-app honest-host check that compares running bytes against this manifest.
console.log(`Uploading ${INTEGRITY_FILENAME}...`);
const integrityBuffer = readFileSync('dist/integrity.json');
const integrityUpload = await httpRequest('PUT', INTEGRITY_URL, integrityBuffer, {
  'Content-Type': 'application/json',
});
if (integrityUpload.status !== 200 && integrityUpload.status !== 201) {
  console.error(`Integrity manifest upload failed — HTTP ${integrityUpload.status}`);
  console.error(integrityUpload.body.slice(0, 400));
  process.exit(1);
}
console.log(`Uploaded — HTTP ${integrityUpload.status}`);

// Create the GitLab Release
console.log(`Creating release ${releaseName}...`);
const releasePayload = Buffer.from(
  JSON.stringify({
    name: releaseName,
    tag_name: TAG,
    tag_message: TAG,
    ref: SHA,
    description,
    assets: {
      links: [
        { name: FILENAME, url: PKG_URL, link_type: 'package' },
        { name: INTEGRITY_FILENAME, url: INTEGRITY_URL, link_type: 'package' },
      ],
    },
  }),
);
const release = await httpRequest('POST', `${PROJECT_URL}/releases`, releasePayload, {
  'Content-Type': 'application/json',
});
if (release.status === 201) {
  console.log(`Release ${TAG} created.`);
} else {
  console.error(`Release creation failed — HTTP ${release.status}`);
  console.error(release.body.slice(0, 400));
  process.exit(1);
}
