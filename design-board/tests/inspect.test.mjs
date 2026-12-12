// Run with node --test design-board/tests/inspect.test.mjs and a local Chromium browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const cli = fileURLToPath(new URL('../scripts/board.sh', import.meta.url));
async function inspect(args, env = process.env) {
  const { stdout } = await promisify(execFile)('bash', [cli, 'inspect', ...args], { env, timeout: 55000 });
  return JSON.parse(stdout);
}

test('rejects unsupported inputs and reports browser failures as JSON', async () => {
  await assert.rejects(inspect(['file:///index.html']), e => e.code === 1 && JSON.parse(e.stdout).error === 'usage');
  await assert.rejects(inspect(['http://localhost/'], { ...process.env, CHROME_PATH: '/missing/chrome' }),
    e => e.code === 2 && JSON.parse(e.stdout).error === 'inspection_failed');
});

test('checks actual layouts, writes viewport PNGs and leaves no browser profile', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'inspect-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const server = http.createServer((req, res) => {
    if (req.url === '/empty') return res.writeHead(404, { 'Content-Type': 'text/html' }).end('<!doctype html><body></body>');
    if (req.url !== '/') return res.writeHead(404).end();
    res.setHeader('Content-Type', 'text/html');
    res.end(`<!doctype html>
      <style>
        body { margin: 0 }
        @media (min-width: 700px) and (max-width: 800px) { body { width: 900px } }
        @media (max-width: 500px) { button { overflow: hidden; white-space: nowrap; width: 40px } }
        @media (min-width: 500px) { img { display: none } }
      </style>
      <h1>Orders</h1><button>Download these orders</button><img src="/missing.png">
      <h2 style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:50px">Intentional truncation</h2>`);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  const report = await inspect([url, '--out', dir], { ...process.env, TMPDIR: dir, TEMP: dir, TMP: dir });
  assert.equal(report.ok, true);
  assert.equal(report.total, 3);
  const [desktop, tablet, mobile] = report.viewports;
  assert.deepEqual(desktop.findings, []);
  assert.deepEqual(tablet.findings, [{ rule: 'page-overflow', pixels: 132 }]);
  assert.deepEqual(mobile.findings.map(f => f.rule), ['possible-text-clip', 'broken-image']);
  for (const { screenshot, width, height } of report.viewports) {
    const png = fs.readFileSync(screenshot);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [width, height]);
  }
  const empty = await inspect([url + 'empty']);
  for (const viewport of empty.viewports) {
    assert.equal(viewport.screenshot, undefined);
    assert.deepEqual(viewport.findings, [{ rule: 'http-error', status: 404 }, { rule: 'possibly-empty' }]);
  }
  assert.equal(fs.readdirSync(dir).some(name => name.startsWith('design-board-')), false);
});
