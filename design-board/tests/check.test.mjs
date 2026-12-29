import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../scripts/board.sh', import.meta.url));

function check(t, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'check-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  const out = execFileSync('bash', [cli, 'check', dir, '--no-drift'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const report = JSON.parse(out);
  return { ...report, found: report.findings.map((f) => `${path.basename(f.file)}:${f.rule}`).sort() };
}

test('checks markup in a script that previews share, once', (t) => {
  const page = '<!doctype html><script src="shared.js"></script><h1>Plans</h1>';
  const report = check(t, {
    'a.html': page,
    'b.html': page,
    'shared.js': 'const card = (p) => `<p class="eyebrow">${p.tag}</p><img src="${p.image}">`;',
  });
  assert.equal(report.filesScanned, 3);
  assert.deepEqual(report.found, ['shared.js:eyebrow-kicker', 'shared.js:missing-alt']);
});

test('leaves scripts alone when no page loads them, and skips order-based checks in scripts', (t) => {
  const report = check(t, {
    'a.html': '<!doctype html><script src="shared.js"></script><h1>Plans</h1>',
    'shared.js': 'const row = () => `<h4>Row</h4>`; const title = () => `<h1>Title</h1>`; const sub = () => `<h3>Sub</h3>`;',
    'build.js': 'const html = `<img src="x.png">`;',
  });
  assert.equal(report.filesScanned, 2);
  assert.deepEqual(report.found, []);
});

test('reports relative files that a page or its stylesheet cannot load', (t) => {
  const report = check(t, {
    'a.html': `<!doctype html>
      <link rel="stylesheet" href="css/base.css"><link rel="stylesheet" href='gone.css'>
      <script src="gone.js"></script><img alt="" src="my%20photo.png?v=1"><img alt="" src="gone.png">`,
    'my photo.png': '',
    'css/base.css': '@font-face { src: url("../fonts/here.woff2"), url(gone.woff2) }',
    'fonts/here.woff2': '',
  });
  assert.deepEqual(report.found, ['a.html:missing-local-file', 'a.html:missing-local-file', 'a.html:missing-local-file', 'base.css:missing-local-file']);
});

test('does not guess about URLs, root paths, templates or comments', (t) => {
  const report = check(t, {
    'a.html': `<!doctype html>
      <!-- <script src="old.js"></script> -->
      <link rel="stylesheet" href="https://example.com/a.css"><link rel="icon" href="icon.svg">
      <script type="module" src="/src/main.js"></script><script src="//cdn.example.com/x.js"></script>
      <img alt="" src="data:image/gif;base64,AAAA"><img alt="" src="{{ photo }}"><img alt="" src="\${photo}">`,
  });
  assert.deepEqual(report.found, []);
});
