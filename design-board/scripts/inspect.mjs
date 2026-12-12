#!/usr/bin/env node
// Usage: board.sh inspect <http(s)-url> [--out <directory>]
// Exit 0 for a completed inspection (read total), 1 for usage, 2 if inspection failed.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { VIEWPORTS } from './viewports.mjs';

function browserPath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const names = process.platform === 'win32' ? ['chrome.exe', 'msedge.exe']
    : ['google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge'];
  const candidates = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    ...[process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
      .filter(Boolean).flatMap(dir => ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe']
        .map(file => path.join(dir, file))),
    ...(process.env.PATH || '').split(path.delimiter).filter(Boolean).flatMap(dir => names.map(name => path.join(dir, name))),
  ];
  return candidates.find(file => fs.existsSync(file));
}

// This function runs inside the page. Leave interaction, cropping and visual judgment to the reviewer.
async function measure() {
  await document.fonts.ready;
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const root = document.documentElement;
  const findings = [];
  const overflow = root.scrollWidth - root.clientWidth;
  if (overflow > 1) findings.push({ rule: 'page-overflow', pixels: overflow });
  if (!document.body?.innerText.trim() && !document.querySelector('img,svg,video,canvas,iframe')) {
    findings.push({ rule: 'possibly-empty' });
  }
  for (const el of document.querySelectorAll('img,h1,h2,h3,h4,h5,h6,button,[role="button"],[role="heading"]')) {
    const style = getComputedStyle(el);
    if (!el.getClientRects().length || style.visibility !== 'visible') continue;
    const element = el.localName + (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + el.classList[0] : '');
    if (el instanceof HTMLImageElement) {
      if (el.complete && !el.naturalWidth) {
        const src = el.currentSrc || el.getAttribute('src') || '';
        findings.push({ rule: 'broken-image', element, src: src.split(/[?#]/)[0].slice(0, 150) });
      }
      continue;
    }
    if (!el.clientWidth || !el.innerText?.trim() || style.textOverflow === 'ellipsis' || style.webkitLineClamp !== 'none') continue;
    for (const axis of ['X', 'Y']) {
      const size = axis === 'X' ? 'Width' : 'Height';
      const pixels = el['scroll' + size] - el['client' + size];
      if (pixels > 1 && ['clip', 'hidden'].includes(style['overflow' + axis])) {
        findings.push({ rule: 'possible-text-clip', element, axis, pixels });
      }
    }
  }
  return { findings, status: performance.getEntriesByType('navigation')[0]?.responseStatus };
}

// Chromium's DevTools pipe carries NUL-terminated JSON. Only one command is outstanding at a time.
async function* messages(stream) {
  let buffer = '';
  for await (const chunk of stream.setEncoding('utf8')) {
    const parts = (buffer + chunk).split('\0');
    buffer = parts.pop();
    for (const part of parts) yield JSON.parse(part);
  }
  throw new Error('Browser closed unexpectedly. Check CHROME_PATH and headless browser support.');
}

async function inspect(browser, url, out) {
  const input = browser.stdio[3];
  const replies = messages(browser.stdio[4]);
  let id = 0;
  async function until(matches) {
    for (;;) {
      const { value } = await replies.next();
      if (matches(value)) return value;
    }
  }
  async function send(method, params = {}, sessionId) {
    input.write(JSON.stringify({ id: ++id, method, params, sessionId }) + '\0');
    const reply = await until(msg => msg.id === id);
    if (reply.error) throw new Error(method + ': ' + reply.error.message);
    return reply.result;
  }

  const results = [];
  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const page = (method, params) => send(method, params, sessionId);
    await page('Emulation.setDeviceMetricsOverride', { ...viewport, deviceScaleFactor: 1, mobile: false });
    await page('Page.enable');
    await page('Page.setLifecycleEventsEnabled', { enabled: true });
    const nav = await page('Page.navigate', { url });
    if (nav.errorText || !nav.loaderId || nav.isDownload) throw new Error(nav.errorText || 'Expected a page');
    await until(msg => msg.sessionId === sessionId && msg.method === 'Page.lifecycleEvent'
      && msg.params.loaderId === nav.loaderId && msg.params.name === 'load');
    const response = await page('Runtime.evaluate', {
      expression: '(' + measure.toString() + ')()', awaitPromise: true, returnByValue: true,
    });
    if (response.exceptionDetails) throw new Error('Could not measure ' + name + ' layout');
    const result = { name, ...viewport, ...response.result.value };
    if (result.status >= 400) result.findings.unshift({ rule: 'http-error', status: result.status });
    if (out) {
      const { data } = await page('Page.captureScreenshot', { format: 'png' });
      result.screenshot = path.join(out, name + '.png');
      fs.writeFileSync(result.screenshot, data, { encoding: 'base64', flag: 'wx' });
    }
    results.push(result);
    await send('Target.closeTarget', { targetId });
  }
  return results;
}

async function run(url, out) {
  const executable = browserPath();
  if (!executable) throw new Error('Set CHROME_PATH to Chrome, Chromium or Edge, or inspect manually.');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'design-board-'));
  const browser = spawn(executable, [
    '--headless', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--remote-debugging-pipe', '--user-data-dir=' + profile, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const closed = once(browser, 'close').catch(() => {});
  let timedOut = false;
  const stop = () => browser.kill('SIGKILL');
  const timer = setTimeout(() => { timedOut = true; stop(); }, 45000);
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  try {
    await once(browser, 'spawn');
    // A browser exit also closes the read pipe, which reports the failure to the caller.
    browser.stdio[3].on('error', () => {});
    return await inspect(browser, url, out);
  } catch (error) {
    if (timedOut) throw new Error('Inspection timed out after 45 seconds. Verify the page manually.');
    throw error;
  } finally {
    browser.kill();
    browser.stdio[3]?.destroy();
    browser.stdio[4]?.destroy();
    await closed;
    clearTimeout(timer);
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  }
}

const [target, flag, dir, ...extra] = process.argv.slice(2);
let url;
try { url = new URL(target); } catch { /* report usage below */ }
if (!url || !['http:', 'https:'].includes(url.protocol) || (flag !== undefined && (flag !== '--out' || !dir)) || extra.length) {
  console.log(JSON.stringify({ ok: false, error: 'usage', message: 'board.sh inspect <http(s) URL> [--out <directory>]' }));
  process.exitCode = 1;
} else {
  try {
    // Give each run its own folder so a second pass preserves the baseline.
    if (dir) fs.mkdirSync(dir, { recursive: true });
    const out = dir && fs.mkdtempSync(path.resolve(dir) + path.sep + 'inspect-');
    const viewports = await run(url.href, out);
    const total = viewports.reduce((sum, v) => sum + v.findings.length, 0);
    console.log(JSON.stringify({ ok: true, total, viewports }));
  } catch (error) {
    console.log(JSON.stringify({ ok: false, error: 'inspection_failed', message: error.message }));
    process.exitCode = 2;
  }
}
