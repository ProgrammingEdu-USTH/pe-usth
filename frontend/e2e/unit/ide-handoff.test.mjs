import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  MAX_IDE_CODE_CHARS,
  MAX_IDE_PARAM_CHARS,
  decodeIdeCode,
  encodeIdeCode,
  ideCodeHref,
  readIdeCodeFromHash,
} from '../../src/lib/ide-handoff.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const roundTrip = (code) => decodeIdeCode(encodeIdeCode(code));

test('mã hoá → giải mã trả lại đúng từng ký tự: xuống dòng, nháy, dấu tiếng Việt', () => {
  const samples = [
    'print(1+1)\n',
    'print("xin chào")\nprint(\'a\\tb\')\n',
    'print("Tôi là process", os.getpid(), "- cha của tôi là", os.getppid())\n',
    'def ancestors(table, pid):\n    out = [pid]\n\n    while pid:\n        pid = table[pid]\n    return out\n',
    'print("xong 🎉")\n',
  ];
  for (const code of samples) assert.equal(roundTrip(code), code, JSON.stringify(code));
});

test('mã THẬT của giáo trình đi qua được: khung main.py và ví dụ của cả 48 bài', () => {
  const dir = join(ROOT, 'scripts', 'pe-v4', 'out-advanced', 'lessons');
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  assert.equal(files.length, 48);
  let checked = 0;
  let withDiacritics = 0;
  let longest = 0;
  for (const f of files) {
    const one = JSON.parse(readFileSync(join(dir, f), 'utf8')).content_json.step_1 ?? {};
    for (const code of [one.brief?.code, one.code?.source]) {
      if (!code) continue;
      checked++;
      longest = Math.max(longest, code.length);
      if (/[^\u0000-\u007f]/.test(code)) withDiacritics++;
      assert.equal(roundTrip(code), code, `${f}: mã bài không đi qua được vòng mã hoá`);
      assert.match(ideCodeHref(code), /^\/ide#code=[A-Za-z0-9_-]+$/, f);
    }
  }
  assert.ok(checked >= 48, `chỉ kiểm được ${checked} đoạn mã — ít bất thường`);
  assert.ok(withDiacritics > 0, 'không đoạn mã thật nào có ký tự ngoài ASCII?');
  assert.ok(longest < MAX_IDE_CODE_CHARS / 2, `mã dài nhất ${longest} ký tự — đã sát trần`);
});

test('fragment giữ nguyên ý nghĩa: chỉ dùng ký tự an toàn, không có + / =', () => {
  const code = 'x = "ÿûÿûÿû"\n'.repeat(20);
  const encoded = encodeIdeCode(code);
  assert.doesNotMatch(encoded, /[+/=]/, 'fragment còn ký tự cần mã hoá lại');
  assert.equal(decodeIdeCode(encoded), code);
  assert.equal(readIdeCodeFromHash(`#code=${encoded}`), code);
  assert.equal(readIdeCodeFromHash(`code=${encoded}`), code, 'thiếu dấu # vẫn phải đọc được');
  assert.equal(readIdeCodeFromHash(`#foo=1&code=${encoded}`), code);
});

test('tham số méo hoặc thiếu thì trả null, KHÔNG ném lỗi (trang phải còn sống)', () => {
  const bad = [
    undefined,
    null,
    '',
    '   ',
    'không-phải-base64',
    'cHJpbnQ=',
    'cHJpbnQ+',
    '!!!!',
    'a',
    '_____',
    'AA',
    'AAAA',
  ];
  for (const raw of bad) assert.equal(decodeIdeCode(raw), null, JSON.stringify(raw));
  for (const hash of [undefined, '', '#', '#foo=1', '#code=', '#code=!!!'])
    assert.equal(readIdeCodeFromHash(hash), null, JSON.stringify(hash));
});

test('quá dài thì không bàn giao: chặn cả lúc mã hoá và lúc giải mã', () => {
  const ok = 'p'.repeat(MAX_IDE_CODE_CHARS);
  assert.equal(roundTrip(ok), ok, 'đúng bằng trần thì vẫn phải đi qua');
  const tooLong = 'p'.repeat(MAX_IDE_CODE_CHARS + 1);
  assert.equal(encodeIdeCode(tooLong), null);
  assert.equal(ideCodeHref(tooLong), null, 'mã quá dài thì không dựng được link → ẩn nút');
  assert.equal(decodeIdeCode('A'.repeat(MAX_IDE_PARAM_CHARS + 1)), null);
  const sneaky = Buffer.from('q'.repeat(MAX_IDE_CODE_CHARS + 1), 'utf8').toString('base64url');
  assert.ok(sneaky.length < MAX_IDE_PARAM_CHARS, 'ca này phải lọt qua được trần của tham số');
  assert.equal(decodeIdeCode(sneaky), null);
});

test('mã rỗng hoặc chỉ khoảng trắng thì không có gì để thử', () => {
  for (const code of ['', '   ', '\n\n', '\t']) {
    assert.equal(encodeIdeCode(code), null, JSON.stringify(code));
    assert.equal(ideCodeHref(code), null, JSON.stringify(code));
  }
  assert.equal(decodeIdeCode(Buffer.from('   ', 'utf8').toString('base64url')), null);
});

