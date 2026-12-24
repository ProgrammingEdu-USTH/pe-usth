#!/usr/bin/env node
import { createRequire } from 'node:module';
import { mkdir, readdir, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const ANIM_DIR = path.join(ROOT, 'frontend', 'public', 'static', 'anim');
const OUT_DIR = path.join(ROOT, 'scripts', 'pe-v4', 'out', 'figures');
const WIDTH = 1280;
const HEIGHT = 640;
const SCALE = 2;
const SETTLE_MS = 250;

function loadPlaywright() {
  const require = createRequire(path.join(ROOT, 'frontend', 'package.json'));
  try {
    return require('playwright');
  } catch {
    fail(
      'Không nạp được `playwright` từ frontend/node_modules.\n' +
        '  Cài: cd frontend && npm install',
    );
  }
}

function fail(message) {
  console.error('LỖI: ' + message);
  process.exit(1);
}

const args = process.argv.slice(2);
const force = args.includes('--force');
const names = args.filter((a) => !a.startsWith('--')).map((a) => path.basename(a, '.svg'));

let entries;
try {
  entries = (await readdir(ANIM_DIR)).filter((f) => f.endsWith('.svg')).sort();
} catch {
  fail(`Không mở được ${path.relative(ROOT, ANIM_DIR)} — chưa có hình nào thì chưa có gì để chụp.`);
}
if (names.length) {
  const missing = names.filter((n) => !entries.includes(`${n}.svg`));
  if (missing.length) fail(`không có hình: ${missing.join(', ')}`);
  entries = names.map((n) => `${n}.svg`);
}
if (!entries.length) {
  console.log(`Không có hình .svg nào trong ${path.relative(ROOT, ANIM_DIR)} — bỏ qua.`);
  process.exit(0);
}

const { chromium } = loadPlaywright();
await mkdir(OUT_DIR, { recursive: true });

async function needsShot(svg, png) {
  if (force) return true;
  try {
    const [a, b] = await Promise.all([stat(svg), stat(png)]);
    return a.mtimeMs > b.mtimeMs;
  } catch {
    return true;
  }
}

const todo = [];
let kept = 0;
for (const file of entries) {
  const svg = path.join(ANIM_DIR, file);
  const png = path.join(OUT_DIR, file.replace(/\.svg$/, '.png'));
  if (await needsShot(svg, png)) todo.push({ file, svg, png });
  else kept++;
}

if (!todo.length) {
  console.log(`Hình PNG: ${kept} giữ nguyên (không có SVG nào đổi), 0 chụp mới.`);
  process.exit(0);
}

let browser;
try {
  browser = await chromium.launch();
} catch (err) {
  fail(
    'Không mở được Chromium của Playwright.\n' +
      `  ${String(err.message || err).split('\n')[0]}\n` +
      '  Cài trình duyệt: cd frontend && npx playwright install chromium\n' +
      '  (shot.mjs chỉ chụp PNG cho sổ tay; build.py và frontend không cần Chromium.)',
  );
}

const context = await browser.newContext({
  viewport: { width: WIDTH, height: HEIGHT },
  deviceScaleFactor: SCALE,
  reducedMotion: 'reduce',
});
const page = await context.newPage();

const failures = [];
let shot = 0;
for (const { file, svg, png } of todo) {
  try {
    await page.goto(pathToFileURL(svg).href, { waitUntil: 'load', timeout: 15000 });
    await page.waitForTimeout(SETTLE_MS);
    const buffer = await page.screenshot({
      clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT },
      type: 'png',
    });
    await writeFile(png, buffer);
    shot++;
  } catch (err) {
    failures.push(`${file}: ${String(err.message || err).split('\n')[0]}`);
  }
}

await browser.close();

console.log(
  `Hình PNG -> ${path.relative(ROOT, OUT_DIR)}: ${shot} chụp mới, ${kept} giữ nguyên` +
    (failures.length ? `, ${failures.length} LỖI` : '') +
    ` (${WIDTH}x${HEIGHT} @${SCALE}x, reduced-motion).`,
);
for (const f of failures) console.error('  ✗ ' + f);
process.exit(failures.length ? 1 : 0);
