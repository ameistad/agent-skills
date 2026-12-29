#!/usr/bin/env node
// design-board static checker: zero-dependency anti-slop, craft-floor, a11y,
// and DESIGN.md drift checks for HTML, CSS, SCSS, JSX, TSX, Vue, and Svelte files.
// Scripts an HTML file loads by relative path are checked too, since previews can
// share markup that way. Other .js files are left alone.
//
// Usage:
//   check.mjs <path...> [--design-md <file>] [--no-drift]
//
// Status messages go to stderr; machine-readable JSON goes to stdout.
// Exit codes: 0 ok (even if findings exist; inspect summary), 1 usage error.

import fs from 'node:fs';
import path from 'node:path';

const SCAN_EXTS = new Set(['.html', '.htm', '.css', '.scss', '.jsx', '.tsx', '.vue', '.svelte']);
const SKIP_DIRS = new Set([
  'node_modules', '.git', 'dist', 'build', '.next', '.nuxt', '.svelte-kit',
  '.astro', 'coverage', '.turbo', '.cache', 'out', 'vendor',
]);

const BANNED_DISPLAY_FONTS = [
  'Fraunces', 'Playfair Display', 'Cormorant', 'Lora', 'Crimson', 'Newsreader',
  'Syne', 'Space Grotesk', 'Space Mono', 'IBM Plex', 'DM Sans', 'DM Serif',
  'Outfit', 'Plus Jakarta Sans', 'Instrument Sans',
];

function parseArgs(argv) {
  const out = { paths: [], designMd: null, noDrift: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--design-md' && argv[i + 1]) out.designMd = argv[++i];
    else if (a === '--no-drift') out.noDrift = true;
    else if (!a.startsWith('--')) out.paths.push(a);
  }
  return out;
}

function walk(target, files = []) {
  const abs = path.resolve(target);
  if (!fs.existsSync(abs)) return files;
  const st = fs.statSync(abs);
  if (st.isFile()) {
    if (SCAN_EXTS.has(path.extname(abs).toLowerCase())) files.push(abs);
    return files;
  }
  if (!st.isDirectory()) return files;
  for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name) && !entry.name.startsWith('.')) {
        walk(path.join(abs, entry.name), files);
      }
    } else if (entry.isFile() && SCAN_EXTS.has(path.extname(entry.name).toLowerCase())) {
      files.push(path.join(abs, entry.name));
    }
  }
  return files;
}

// ---------- files an HTML page loads by relative path ----------

// Resolve a reference to a path on disk. Returns null for anything that is not a
// plain relative path: URLs, root-absolute paths, fragments and template expressions.
function resolveLocal(fromFile, ref) {
  const clean = ref.trim().split(/[?#]/)[0];
  if (!clean || /^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(clean) || /[{}<>$]/.test(clean)) return null;
  try { return path.resolve(path.dirname(fromFile), decodeURIComponent(clean)); } catch { return null; }
}

function localRefs(file, text, isCss) {
  const refs = [];
  const add = (ref, idx) => {
    const target = resolveLocal(file, ref);
    if (target) refs.push({ ref, idx, target });
  };
  if (isCss) {
    const css = text.replace(/\/\*[\s\S]*?\*\//g, (c) => ' '.repeat(c.length));
    for (const m of css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^"')\s]+))\s*\)/gi)) add(m[1] ?? m[2] ?? m[3], m.index);
    return refs;
  }
  const html = text.replace(/<!--[\s\S]*?-->/g, (c) => ' '.repeat(c.length));
  if (/<base\b[^>]*\bhref\s*=/i.test(html)) return refs;
  for (const m of html.matchAll(/<(script|img|link)\b[^>]*>/gi)) {
    const tag = m[1].toLowerCase();
    if (tag === 'link' && !/\brel\s*=\s*["']?stylesheet\b/i.test(m[0])) continue;
    const attr = m[0].match(tag === 'link' ? /\shref\s*=\s*(?:"([^"]*)"|'([^']*)')/i : /\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (attr) add(attr[1] ?? attr[2], m.index);
  }
  return refs;
}

const isFile = (p) => fs.existsSync(p) && fs.statSync(p).isFile();

function isSharedScript(target) {
  return /\.m?js$/i.test(target) && !/\.min\.m?js$/i.test(target)
    && !target.split(path.sep).some((part) => part === 'node_modules' || part === 'vendor');
}

function lineOf(text, idx) {
  let line = 1;
  for (let i = 0; i < idx && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) line++;
  }
  return line;
}

function snippetAt(text, idx) {
  const start = text.lastIndexOf('\n', idx) + 1;
  const end = text.indexOf('\n', idx);
  return text.slice(start, end === -1 ? text.length : end).trim().slice(0, 120);
}

// ---------- WCAG 2.1 contrast ----------

function parseHex(hex) {
  const raw = hex.replace('#', '').trim();
  if (raw.length === 3) {
    return [0, 1, 2].map((i) => parseInt(raw[i] + raw[i], 16));
  }
  if (raw.length === 6) {
    return [0, 2, 4].map((i) => parseInt(raw.slice(i, i + 2), 16));
  }
  return null;
}

function luminance([r, g, b]) {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function contrastRatio(hex1, hex2) {
  const c1 = parseHex(hex1);
  const c2 = parseHex(hex2);
  if (!c1 || !c2) return null;
  const l1 = luminance(c1);
  const l2 = luminance(c2);
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

function normalizeHex(hex) {
  const raw = hex.replace('#', '').toLowerCase();
  if (raw.length === 3) return '#' + raw[0] + raw[0] + raw[1] + raw[1] + raw[2] + raw[2];
  if (raw.length === 6) return '#' + raw;
  return null;
}

// ---------- per-file checks ----------

function checkFile(absPath, relPath, text, findings) {
  const ext = path.extname(absPath).toLowerCase();
  const isScript = ['.js', '.mjs'].includes(ext);
  const isMarkup = isScript || ['.html', '.htm', '.jsx', '.tsx', '.vue', '.svelte'].includes(ext);
  const isCss = ['.css', '.scss', '.html', '.htm', '.vue', '.svelte'].includes(ext);

  const add = (rule, severity, idx, message) => {
    findings.push({
      rule,
      severity,
      file: relPath,
      line: lineOf(text, idx),
      message,
      snippet: snippetAt(text, idx),
    });
  };

  // 1. Eyebrow / kicker ban (craft-floor.md)
  const eyebrowRe = /(?:class(?:Name)?\s*=\s*["'`][^"'`]*\b(?:eyebrow|kicker)\b[^"'`]*["'`]|\.(?:eyebrow|kicker)\b)/gi;
  for (const m of text.matchAll(eyebrowRe)) {
    add('eyebrow-kicker', 'error', m.index, 'Eyebrow or kicker label detected (banned in craft-floor.md). Let the heading carry its own weight.');
  }

  // 2. Banned display fonts (new-work.md)
  const fontRe = new RegExp(`\\b(${BANNED_DISPLAY_FONTS.map((f) => f.replace(/\s+/g, '[\\s+]+')).join('|')})\\b`, 'gi');
  const seenFonts = new Set();
  for (const m of text.matchAll(fontRe)) {
    const key = m[1].toLowerCase().replace(/\+/g, ' ');
    if (seenFonts.has(key)) continue;
    seenFonts.add(key);
    add('banned-display-font', 'warn', m.index, `Default AI display font "${m[1]}" referenced. Confirm it was pinned by the brief or existing brand.`);
  }

  // 3. Gradient text
  const gradTextRe = /(?:-webkit-)?background-clip\s*:\s*text|\bbg-clip-text\b/gi;
  for (const m of text.matchAll(gradTextRe)) {
    add('gradient-text', 'warn', m.index, 'Gradient text detected. Emphasis should come from weight or size unless pinned by the brief.');
  }

  // 4. All-caps labels
  const upperRe = /text-transform\s*:\s*uppercase|\bclass(?:Name)?\s*=\s*["'`][^"'`]*\buppercase\b[^"'`]*["'`]/gi;
  for (const m of text.matchAll(upperRe)) {
    add('uppercase-label', 'warn', m.index, 'All-caps text styling detected. Prefer sentence case unless earned by the subject.');
  }

  // 5. Hard offset shadow (4px 4px 0)
  const hardShadowRe = /box-shadow\s*:[^;]*\b[2-9]px\s+[2-9]px\s+0(?:px)?\b/gi;
  for (const m of text.matchAll(hardShadowRe)) {
    add('hard-offset-shadow', 'info', m.index, 'Hard zero-blur offset shadow detected. Only appropriate if the visual world is brutalist.');
  }

  // 6. Outline none without focus-visible
  const outlineNoneRe = /outline\s*:\s*(?:none|0)\b/gi;
  const hasFocusVisible = /:focus-visible\b|\bfocus-visible:/i.test(text);
  for (const m of text.matchAll(outlineNoneRe)) {
    if (!hasFocusVisible) {
      add('missing-focus-visible', 'error', m.index, 'outline: none/0 used without any :focus-visible replacement in this file.');
    }
  }

  // 7. Small body font size (<16px)
  if (isCss) {
    const bodyFontRe = /\b(?:html|body)\s*\{[^}]*font-size\s*:\s*(\d+(?:\.\d+)?)px/gi;
    for (const m of text.matchAll(bodyFontRe)) {
      const sz = parseFloat(m[1]);
      if (sz > 0 && sz < 16) {
        add('small-body-font', 'warn', m.index, `Body font-size is ${sz}px (craft-floor/typeset expects 16px or more on the web).`);
      }
    }
  }

  // 8. Inline hex contrast check inside CSS rule blocks (background + color)
  if (isCss) {
    const blockRe = /([^{}]+)\{([^{}]+)\}/g;
    for (const m of text.matchAll(blockRe)) {
      const body = m[2];
      const bgMatch = body.match(/background(?:-color)?\s*:\s*(#[0-9a-fA-F]{3,6})\b/);
      const fgMatch = body.match(/(?:^|[;\s])color\s*:\s*(#[0-9a-fA-F]{3,6})\b/);
      if (bgMatch && fgMatch) {
        const ratio = contrastRatio(bgMatch[1], fgMatch[1]);
        if (ratio !== null && ratio < 4.5) {
          add(
            'low-contrast-pair',
            'error',
            m.index,
            `Contrast ratio ${ratio.toFixed(2)}:1 between ${fgMatch[1]} and ${bgMatch[1]} is below 4.5:1 for normal text.`,
          );
        }
      }
    }
  }

  // 9. Markup-specific checks
  if (isMarkup) {
    // Missing alt on <img>
    const imgRe = /<img\b[^>]*>/gi;
    for (const m of text.matchAll(imgRe)) {
      if (!/\balt\s*=/i.test(m[0])) {
        add('missing-alt', 'error', m.index, '<img> element is missing an alt attribute.');
      }
    }

    // Arrow appended to buttons or links
    const arrowCtaRe = /<(?:button|a)\b[^>]*>[^<]*(?:→|&rarr;|&#8594;)[^<]*<\/(?:button|a)>/gi;
    let arrowCount = 0;
    let firstArrowIdx = -1;
    for (const m of text.matchAll(arrowCtaRe)) {
      arrowCount++;
      if (firstArrowIdx === -1) firstArrowIdx = m.index;
    }
    if (arrowCount >= 2) {
      add('arrow-on-cta', 'warn', firstArrowIdx, `Arrow glyph (→) appended to ${arrowCount} buttons/links. Avoid appending an arrow to every CTA.`);
    }

    // Decorative section numbers (01, 02, 03)
    const secNumRe = />\s*0[1-9]\s*(?:\/|\.|—|-)?\s*</g;
    const secMatches = [...text.matchAll(secNumRe)];
    if (secMatches.length >= 2) {
      add('decorative-section-number', 'warn', secMatches[0].index, `Found ${secMatches.length} decorative section numbers (01 / 02 / ...). Remove unless content is a real sequence.`);
    }

    // The remaining checks read document order, which a script's source order does not give.
    if (isScript) return;

    // Skipped heading levels
    const headings = [...text.matchAll(/<h([1-6])\b/gi)].map((m) => ({ level: Number(m[1]), idx: m.index }));
    for (let i = 1; i < headings.length; i++) {
      if (headings[i].level > headings[i - 1].level + 1) {
        add('skipped-heading', 'warn', headings[i].idx, `Heading level jumps from <h${headings[i - 1].level}> to <h${headings[i].level}>.`);
        break;
      }
    }

    // Nested .card inside .card (simple heuristic)
    const nestedCardRe = /class(?:Name)?\s*=\s*["'][^"']*\bcard\b[^"']*["'][^>]*>[\s\S]{0,600}class(?:Name)?\s*=\s*["'][^"']*\bcard\b[^"']*["']/gi;
    for (const m of text.matchAll(nestedCardRe)) {
      add('nested-cards', 'warn', m.index, 'Possible card nested inside a card. Cards nested in cards are always wrong.');
      break;
    }
  }
}

// ---------- DESIGN.md drift check ----------

function findDesignMd(explicitPath, scanPaths) {
  if (explicitPath) {
    const abs = path.resolve(explicitPath);
    return fs.existsSync(abs) ? abs : null;
  }
  const candidates = [path.resolve('DESIGN.md')];
  for (const p of scanPaths) {
    const abs = path.resolve(p);
    const dir = fs.existsSync(abs) && fs.statSync(abs).isDirectory() ? abs : path.dirname(abs);
    candidates.push(path.join(dir, 'DESIGN.md'));
  }
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  }
  return null;
}

function checkDesignDrift(designMdPath, allCodeText) {
  const md = fs.readFileSync(designMdPath, 'utf8');
  const idMatch = md.match(/##\s+Identity([\s\S]*?)(?:\n##\s+|$)/i);
  const section = idMatch ? idMatch[1] : md;

  const docHexes = new Set();
  for (const m of section.matchAll(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)) {
    const norm = normalizeHex(m[0]);
    if (norm) docHexes.add(norm);
  }

  const codeHexes = new Set();
  for (const m of allCodeText.matchAll(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)) {
    const norm = normalizeHex(m[0]);
    if (norm) codeHexes.add(norm);
  }

  const missingColors = [...docHexes].filter((h) => !codeHexes.has(h));
  return {
    designMd: path.relative(process.cwd(), designMdPath) || designMdPath,
    documentedColors: docHexes.size,
    missingColors,
  };
}

// ---------- main ----------

const args = parseArgs(process.argv.slice(2));
if (!args.paths.length) {
  console.error('Usage: check.mjs <path...> [--design-md <file>] [--no-drift]');
  process.stdout.write(JSON.stringify({ ok: false, error: 'usage', message: 'Provide at least one file or directory to check.' }) + '\n');
  process.exit(1);
}

const files = [];
const seen = new Set();
for (const p of args.paths) {
  for (const f of walk(p)) {
    if (!seen.has(f)) { seen.add(f); files.push(f); }
  }
}

// A missing shared file breaks every preview that loads it, and nothing else reports it.
const findings = [];
const linkedCss = new Set();
const checkRefs = (file, isCss) => {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return; }
  for (const { ref, idx, target } of localRefs(file, text, isCss)) {
    if (!isFile(target)) {
      findings.push({
        rule: 'missing-local-file',
        severity: 'error',
        file: path.relative(process.cwd(), file) || file,
        line: lineOf(text, idx),
        message: `"${ref}" does not exist at that path. The page will render without it.`,
        snippet: snippetAt(text, idx),
      });
    } else if (!isCss && /\.css$/i.test(target)) linkedCss.add(target);
    else if (!isCss && isSharedScript(target) && !seen.has(target)) { seen.add(target); files.push(target); }
  }
};
for (const f of files.filter((f) => /\.html?$/i.test(f))) checkRefs(f, false);
for (const f of linkedCss) checkRefs(f, true);

console.error(`Checking ${files.length} file(s)...`);

let hasMotion = false;
let hasReducedMotion = false;
let firstMotionFile = '';
let firstMotionIdx = 0;
let firstMotionText = '';
let allCodeText = '';

for (const f of files) {
  let text;
  try { text = fs.readFileSync(f, 'utf8'); } catch { continue; }
  const rel = path.relative(process.cwd(), f) || f;
  allCodeText += '\n' + text;
  checkFile(f, rel, text, findings);

  if (!hasMotion) {
    const m = text.match(/@keyframes\b|animation(?:-name)?\s*:/i);
    if (m) {
      hasMotion = true;
      firstMotionFile = rel;
      firstMotionIdx = m.index;
      firstMotionText = text;
    }
  }
  if (/prefers-reduced-motion/i.test(text)) hasReducedMotion = true;
}

if (hasMotion && !hasReducedMotion) {
  findings.push({
    rule: 'missing-reduced-motion',
    severity: 'warn',
    file: firstMotionFile,
    line: lineOf(firstMotionText, firstMotionIdx),
    message: 'Animations defined without any @media (prefers-reduced-motion) rule in the scanned files.',
    snippet: snippetAt(firstMotionText, firstMotionIdx),
  });
}

let designDrift = null;
if (!args.noDrift) {
  const dm = findDesignMd(args.designMd, args.paths);
  if (dm) designDrift = checkDesignDrift(dm, allCodeText);
}

const summary = { error: 0, warn: 0, info: 0, total: findings.length };
const byRule = {};
for (const f of findings) {
  summary[f.severity] = (summary[f.severity] || 0) + 1;
  byRule[f.rule] = (byRule[f.rule] || 0) + 1;
}

process.stdout.write(JSON.stringify({
  ok: true,
  filesScanned: files.length,
  summary,
  byRule,
  findings,
  ...(designDrift ? { designDrift } : {}),
}) + '\n');
