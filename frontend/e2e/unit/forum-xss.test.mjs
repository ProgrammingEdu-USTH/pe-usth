import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SRC = join(__dirname, '..', '..', 'public', 'static', 'js', 'dashboard.js');
const code = readFileSync(SRC, 'utf8');

let failures = 0;
function check(name, cond) {
  if (cond) { console.log('  ✓', name); }
  else { console.error('  ✗', name); failures++; }
}

const escBodies = [...code.matchAll(/function\s+escHtml\s*\(s\)\s*\{([\s\S]*?)\n\s{2}\}/g)];
if (escBodies.length === 0) throw new Error('Không tìm thấy escHtml trong dashboard.js');
const payload = '<img src=x onerror=alert(1)>';
escBodies.forEach((m, i) => {
  // eslint-disable-next-line no-new-func
  const escHtml = new Function('s', m[1]);
  const escaped = escHtml(payload);
  check(`escHtml#${i + 1} chuyển < thành &lt;`, !escaped.includes('<img'));
  check(`escHtml#${i + 1} chuyển > thành &gt;`, !escaped.includes('>'));
  check(`escHtml#${i + 1} giữ nguyên chuỗi thường`, escHtml('An') === 'An');
  check(`escHtml#${i + 1} null-safe (không ném lỗi với null/undefined)`, (() => {
    try { escHtml(null); escHtml(undefined); return true; } catch { return false; }
  })());
});

const authorLine = code.split('\n').find((l) => l.includes('class="fpc-author"'));
check('tìm thấy dòng render fpc-author', !!authorLine);
check(
  'tên tác giả bài viết được escape (escHtml(p.author))',
  !!authorLine && /escHtml\(\s*p\.author\s*\)/.test(authorLine),
);
check(
  'KHÔNG còn nối thô "+ p.author +" chưa escape ở dòng author',
  !!authorLine && !/\+\s*p\.author\s*\+/.test(authorLine),
);

console.log(failures === 0 ? '\nPASS forum-xss' : `\nFAIL forum-xss (${failures})`);
process.exit(failures === 0 ? 0 : 1);
