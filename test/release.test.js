// scripts/release.mjs against a stand-in for GitLab's API: the real script runs as a child process.
// BUG-091: it publishes from main's pipeline, once per version, and creates the tag itself. Which
// pipelines GitLab starts is runtime behaviour this cannot represent; e2e-matrix-helpers.test.js
// guards that configuration.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', 'scripts', 'release.mjs');
const SHA = 'c'.repeat(40);

// gitlab: { release?: status, tag?: { status, sha }, upload?: status }
async function run(gitlab = {}) {
  const calls = [];
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const path = req.url.replace('/api/v4/projects/7', '');
    calls.push({ method: req.method, path, body: Buffer.concat(chunks).toString(), token: req.headers['job-token'] });
    const reply = (status, body = {}) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (req.method === 'GET' && path === '/releases/v9.8.7') return reply(gitlab.release ?? 404);
    if (req.method === 'GET' && path === '/repository/tags/v9.8.7')
      return reply(gitlab.tag?.status ?? 404, { commit: { id: gitlab.tag?.sha } });
    if (req.method === 'PUT') return reply(gitlab.upload ?? 201);
    return reply(201);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const dir = mkdtempSync(join(tmpdir(), 'bucketer-release-'));
  try {
    mkdirSync(join(dir, 'dist'));
    writeFileSync(join(dir, 'package.json'), '{"version":"9.8.7"}');
    writeFileSync(join(dir, 'CHANGELOG.md'), '# Changelog\n\n## [9.8.7] — 2026-12-25 — A title\n\nThe body.\n');
    writeFileSync(join(dir, 'dist', 'index.html'), '<p>page</p>');
    writeFileSync(join(dir, 'dist', 'integrity.json'), '{"a":1}');
    const env = {
      ...process.env,
      CI_COMMIT_SHA: SHA,
      CI_JOB_TOKEN: 'job-token',
      CI_PROJECT_ID: '7',
      CI_API_V4_URL: `http://127.0.0.1:${server.address().port}/api/v4`,
    };
    delete env.CI_COMMIT_TAG;
    const child = spawn(process.execPath, [SCRIPT], { cwd: dir, env });
    let out = '';
    child.stdout.on('data', (c) => (out += c));
    child.stderr.on('data', (c) => (out += c));
    const status = await new Promise((r) => child.on('close', r));
    return { status, out, calls, writes: calls.filter((c) => c.method !== 'GET') };
  } finally {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('release.mjs publishes once, from the merged commit (BUG-091)', () => {
  test('a new version: uploads both files, then creates the tag and release at this commit', async () => {
    const r = await run();
    assert.equal(r.status, 0, r.out);
    const base = '/packages/generic/bucketer/9.8.7/bucketer-v9.8.7';
    assert.deepEqual(
      r.writes.map((c) => `${c.method} ${c.path}`),
      [`PUT ${base}.html`, `PUT ${base}.integrity.json`, 'POST /releases'],
    );
    assert.equal(r.writes[0].body, '<p>page</p>');
    assert.equal(r.writes[1].body, '{"a":1}');
    assert.ok(r.calls.every((c) => c.token === 'job-token'));
    const release = JSON.parse(r.writes[2].body);
    assert.equal(release.tag_name, 'v9.8.7');
    assert.equal(release.ref, SHA, 'the tag is made at the merged commit');
    assert.equal(release.tag_message, 'v9.8.7', 'an annotated tag, as before');
    assert.equal(release.name, 'v9.8.7 — A title');
    assert.equal(release.description, 'The body.');
    assert.equal(release.assets.links.length, 2);
  });

  test('a version already released: succeeds and writes nothing', async () => {
    const r = await run({ release: 200 });
    assert.equal(r.status, 0, r.out);
    assert.deepEqual(r.writes, []);
  });

  test('the tag exists on another commit: fails and writes nothing', async () => {
    const r = await run({ tag: { status: 200, sha: 'd'.repeat(40) } });
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /v9\.8\.7 already exists on another commit/);
    assert.deepEqual(r.writes, []);
  });

  test('the tag exists on this commit: publishes', async () => {
    const r = await run({ tag: { status: 200, sha: SHA } });
    assert.equal(r.status, 0, r.out);
    assert.equal(r.writes.length, 3);
  });

  test('GitLab cannot say whether the release exists: fails and writes nothing', async () => {
    const r = await run({ release: 500 });
    assert.equal(r.status, 1, r.out);
    assert.deepEqual(r.writes, []);
  });

  test('a failed upload creates no release', async () => {
    const r = await run({ upload: 403 });
    assert.equal(r.status, 1, r.out);
    assert.ok(!r.writes.some((c) => c.path === '/releases'));
  });
});
