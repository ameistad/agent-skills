#!/usr/bin/env node
// design-board token extractor: collects CSS custom properties, @theme blocks,
// @font-face rules, and font stylesheet links from a project into one shared
// base.css file so board previews stay token-identical without duplicating CSS.
//
// Usage:
//   tokens.mjs <project-dir> --out <file>
//
// Status messages go to stderr; machine-readable JSON goes to stdout.

import fs from 'node:fs';
import path from 'node:path';

const SKIP_DIRS = new Set([
  'node_modules', '.git', 'dist', 'build', '.next', '.nuxt', '.svelte-kit',
  '.astro', 'coverage', '.turbo', '.cache', 'out', 'vendor',
]);
const CSS_EXTS = new Set(['.css', '.scss']);
const HTML_EXTS = new Set(['.html', '.htm', '.tsx', '.jsx', '.astro', '.svelte', '.vue']);

function parseArgs(argv) {
  const out = { dir: '', outFile: '' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out' && argv[i + 1]) out.outFile = argv[++i];
    else if (!a.startsWith('--') && !out.dir) out.dir = a;
  }
  return out;
}

function walk(dir, cssFiles = [], htmlFiles = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name) && !entry.name.startsWith('.')) {
        walk(path.join(dir, entry.name), cssFiles, htmlFiles);
      }
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      const full = path.join(dir, entry.name);
      if (CSS_EXTS.has(ext)) cssFiles.push(full);
      else if (HTML_EXTS.has(ext)) htmlFiles.push(full);
    }
  }
  return { cssFiles, htmlFiles };
}

function extractBalancedBlocks(text, headerRe) {
  const blocks = [];
  for (const m of text.matchAll(headerRe)) {
    const openIdx = text.indexOf('{', m.index);
    if (openIdx === -1) continue;
    let depth = 0;
    let endIdx = -1;
    for (let i = openIdx; i < text.length; i++) {
      if (text[i] === '{') depth++;
      else if (text[i] === '}') {
        depth--;
        if (depth === 0) { endIdx = i; break; }
      }
    }
    if (endIdx !== -1) {
      blocks.push(text.slice(m.index, endIdx + 1).trim());
    }
  }
  return blocks;
}

const args = parseArgs(process.argv.slice(2));
if (!args.dir || !args.outFile) {
  console.error('Usage: tokens.mjs <project-dir> --out <file>');
  process.stdout.write(JSON.stringify({ ok: false, error: 'usage', message: 'Provide <project-dir> and --out <file>.' }) + '\n');
  process.exit(1);
}

const root = path.resolve(args.dir);
if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
  process.stdout.write(JSON.stringify({ ok: false, error: 'not_found', message: `Directory not found: ${root}` }) + '\n');
  process.exit(1);
}

console.error(`Scanning ${root} for tokens and fonts...`);
const { cssFiles, htmlFiles } = walk(root);

const fontImports = new Set();
const fontFaces = [];
const tokenBlocks = [];
const sources = new Set();
let customProperties = 0;

// 1. Extract font <link> tags from HTML/layout files
const linkFontRe = /<link\b[^>]*href\s*=\s*["'](https?:\/\/[^"']*(?:fonts\.googleapis\.com|use\.typekit\.net|api\.fontshare\.com|fonts\.bunny\.net)[^"']*)["'][^>]*>/gi;
for (const f of htmlFiles) {
  let text;
  try { text = fs.readFileSync(f, 'utf8'); } catch { continue; }
  for (const m of text.matchAll(linkFontRe)) {
    fontImports.add(`@import url("${m[1]}");`);
    sources.add(path.relative(root, f));
  }
}

// 2. Extract @import font URLs, @font-face, and token blocks from CSS/SCSS files
const cssImportRe = /@import\s+url\((["']?https?:\/\/[^"')]+["']?)\)\s*;/gi;
const tokenHeaderRe = /(?:^|\n)[ \t]*(?:@theme\b|:root\b|html\b|\[data-theme[^\]]*\]|\.dark\b|@media\s*\(\s*prefers-color-scheme\s*:\s*(?:dark|light)\s*\))\s*\{/g;
const fontFaceHeaderRe = /@font-face\s*\{/g;

for (const f of cssFiles) {
  let text;
  try { text = fs.readFileSync(f, 'utf8'); } catch { continue; }
  const rel = path.relative(root, f);
  let used = false;

  for (const m of text.matchAll(cssImportRe)) {
    fontImports.add(`@import url(${m[1]});`);
    used = true;
  }

  for (const block of extractBalancedBlocks(text, fontFaceHeaderRe)) {
    fontFaces.push(block);
    used = true;
  }

  for (const block of extractBalancedBlocks(text, tokenHeaderRe)) {
    const props = block.match(/--[A-Za-z0-9_-]+\s*:/g);
    if (props && props.length > 0) {
      customProperties += props.length;
      tokenBlocks.push(`/* ${rel} */\n${block}`);
      used = true;
    }
  }

  if (used) sources.add(rel);
}

const outAbs = path.resolve(args.outFile);
fs.mkdirSync(path.dirname(outAbs), { recursive: true });

const parts = [
  `/* Extracted by design-board tokens.mjs from ${path.basename(root)} */`,
  ...[...fontImports],
  ...fontFaces,
  ...tokenBlocks,
  '*, *::before, *::after { box-sizing: border-box; }',
];

fs.writeFileSync(outAbs, parts.filter(Boolean).join('\n\n') + '\n', 'utf8');

process.stdout.write(JSON.stringify({
  ok: true,
  out: outAbs,
  sources: [...sources],
  fontImports: fontImports.size,
  fontFaces: fontFaces.length,
  tokenBlocks: tokenBlocks.length,
  customProperties,
}) + '\n');
