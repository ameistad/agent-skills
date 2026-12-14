import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../scripts/board.sh', import.meta.url));
function board(...args) {
  return JSON.parse(execFileSync('bash', [cli, ...args], { encoding: 'utf8' }));
}

async function checkPage(url, expected) {
  assert.equal(new URL(url).protocol, 'http:');
  const res = await fetch(url);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /^text\/html\b/);
  assert.equal(await res.text(), expected);
}

test('direct preview links match board frames and stay usable across rounds', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'preview-test-'));
  const payload = path.join(dir, 'round.json');
  const file = 'nested page/Plan #1? 50%.html';
  const html = '<!doctype html><h1>Pricing</h1>';
  fs.mkdirSync(path.join(dir, 'nested page'));
  fs.writeFileSync(path.join(dir, file), html);
  const writeRound = options => fs.writeFileSync(payload, JSON.stringify({ title: 'Pricing', options }));
  let key;
  t.after(() => {
    if (key) board('stop', '--key', key);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  writeRound([{ id: 'page', name: 'Saved', file }]);
  const first = board('start', '--payload', payload);
  key = first.key;
  await checkPage(first.previewUrls.page, html);
  const state = await (await fetch(first.url + 'state')).json();
  assert.equal(new URL(state.board.options[0].preview.src, first.url).href, first.previewUrls.page);

  const revised = '<!doctype html><h1>Revised pricing</h1>';
  writeRound([
    { id: 'page', name: 'Revised', html: revised },
    { id: 'before', name: 'Before', url: first.previewUrls.page },
    { id: 'text', name: 'Description only' },
  ]);
  const next = board('update', '--key', key, '--payload', payload);
  assert.equal(next.url, first.url);
  assert.equal(next.previewUrls.before, first.previewUrls.page);
  assert.equal(next.previewUrls.text, undefined);
  assert.deepEqual(board('status', '--key', key).previewUrls, next.previewUrls);
  await checkPage(next.previewUrls.page, revised);
  await checkPage(first.previewUrls.page, html);
});
