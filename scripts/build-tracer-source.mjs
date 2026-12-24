import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pySource = join(root, 'scripts/tracer/pe_tracer.py');
const stripper = join(root, 'scripts/pe-tracer-strip.py');
const webTarget = join(root, 'frontend/public/static/py/pe_tracer.min.py');

const original = readFileSync(pySource, 'utf8').replace(/\r\n/g, '\n');
const sha = createHash('sha256').update(original, 'utf8').digest('hex');

function runStripper() {
  for (const exe of ['py', 'python3', 'python']) {
    const out = spawnSync(exe, [stripper, pySource], {
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024,
    });
    if (out.error || out.status !== 0) continue;
    return out.stdout.replace(/\r\n/g, '\n');
  }
  throw new Error(
    'Không chạy được scripts/pe-tracer-strip.py: cần Python trên PATH (py / python3).',
  );
}

const stripped = runStripper();
if (!stripped.includes('def _pe_run(')) {
  throw new Error('Bản rút gọn không còn _pe_run — bước rút gọn đã làm hỏng mã.');
}

mkdirSync(dirname(webTarget), { recursive: true });
writeFileSync(
  webTarget,
  [
    '# TỆP SINH TỰ ĐỘNG — ĐỪNG SỬA TAY.',
    '# Nguồn: scripts/tracer/pe_tracer.py (bản rút gọn, bỏ chú thích)',
    '# Sinh lại: node scripts/build-tracer-source.mjs',
    `# sha256 của nguồn: ${sha}`,
    stripped,
    '',
  ].join('\n'),
  'utf8',
);

process.stdout.write(
  `Đã ghi ${Buffer.byteLength(stripped, 'utf8')} byte Python (rút gọn từ `
    + `${Buffer.byteLength(original, 'utf8')} byte) vào ${webTarget}\n`,
);
