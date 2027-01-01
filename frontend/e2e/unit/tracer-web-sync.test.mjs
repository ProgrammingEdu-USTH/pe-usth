import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const WEB = new URL('../../public/static/py/pe_tracer.min.py', import.meta.url);
const NGUON = new URL('../../../scripts/tracer/pe_tracer.py', import.meta.url);

test('tệp nguồn của tracer còn ở chỗ đã khai', () => {
  assert.ok(
    existsSync(NGUON),
    'không thấy scripts/tracer/pe_tracer.py — nếu có ai dời nó thì '
      + 'sửa hằng NGUON trong file này VÀ scripts/build-tracer-source.mjs. Đừng xoá ca này: '
      + 'nó là thứ duy nhất còn canh bản tracer mà trình duyệt tải.',
  );
});

test('sha256 ghi trong bản .min.py khớp nguồn — quên sinh lại là đỏ', () => {
  const nguon = readFileSync(NGUON, 'utf8').replace(/\r\n/g, '\n');
  const web = readFileSync(WEB, 'utf8');
  const m = /# sha256 của nguồn: ([0-9a-f]{64})/.exec(web);
  assert.ok(m, 'bản .min.py thiếu dòng "# sha256 của nguồn:" — sinh lại bằng '
    + 'node scripts/build-tracer-source.mjs');
  const sha = createHash('sha256').update(nguon, 'utf8').digest('hex');
  assert.equal(
    m[1], sha,
    'pe_tracer.min.py đã cũ so với pe_tracer.py — chạy: node scripts/build-tracer-source.mjs',
  );
});

test('bản .min.py còn đủ phần cốt lõi sau khi rút gọn', () => {
  const web = readFileSync(WEB, 'utf8');
  for (const can of ['def _pe_run(', 'sys.settrace', 'PE_BEGIN', 'PE_END', 'PE_LIMITS']) {
    assert.ok(web.includes(can), `thiếu ${can} — bước rút gọn đã làm hỏng mã`);
  }
});

test('và THỰC SỰ là bản rút gọn, không phải bản nguồn chép tay', () => {
  const nguon = readFileSync(NGUON, 'utf8').replace(/\r\n/g, '\n');
  const web = readFileSync(WEB, 'utf8');
  assert.ok(
    Buffer.byteLength(web, 'utf8') < Buffer.byteLength(nguon, 'utf8'),
    `bản web ${Buffer.byteLength(web, 'utf8')} byte, nguồn ${Buffer.byteLength(nguon, 'utf8')} byte`,
  );
  assert.ok(!web.includes('# Vì sao'), 'bản web còn chú thích tiếng Việt của nguồn');
});

test('worker của /ide tải đúng tên file này', () => {
  const w = readFileSync(
    new URL('../../public/static/js/ide.worker.js', import.meta.url),
    'utf8',
  );
  assert.match(
    w,
    /const TRACER = '\/static\/py\/pe_tracer\.min\.py';/,
    'ide.worker.js không còn trỏ tới /static/py/pe_tracer.min.py',
  );
  assert.match(w, /async function trace\(code\) \{[\s\S]{0,200}await layPy\(TRACER\)/, 'trace() không còn tải bộ ghi vết');
  assert.match(w, /function layPy\(duong\) \{[\s\S]{0,120}fetch\(duong,/, 'layPy() không còn fetch');
});
