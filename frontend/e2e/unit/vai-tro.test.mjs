/**
 * VAI TRÒ KHÁCH / NGƯỜI DÙNG (T-03): khoá độc lập để biết "khách" hay "người dùng".
 *
 * Luật: ai chưa đăng nhập tài khoản THẬT đều là khách — gồm cả người còn giữ phiên tài khoản khách cũ. Bản TS
 * (`src/lib/phien-token.ts`) và bản JS cho trang tĩnh (`public/static/js/vai-tro.js`) phải cho cùng kết quả trên cùng token.
 *
 * ABLATE (ghi số đỏ thật khi chạy): đổi `loai` thành luôn 'nguoi-dung' → xem ghi chú cuối commit; bản JS đảo điều kiện email → đỏ.
 * Chạy: cd frontend && npm run test:unit
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const HERE = dirname(fileURLToPath(import.meta.url));
const FRONT = join(HERE, '..', '..');

const kho = new Map();
globalThis.window = { __PE_API_ORIGIN: 'http://api.test' };
globalThis.document = { cookie: '' };
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: (k) => (kho.has(k) ? kho.get(k) : null), setItem: (k, v) => void kho.set(k, String(v)), removeItem: (k) => void kho.delete(k) },
  configurable: true, writable: true,
});

const { vaiTroTuToken, subTuToken } = await import('../../src/lib/phien-token.ts');
const phien = await import('../../src/lib/auth-session.ts');

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const tok = (p) => `${b64({ alg: 'HS256' })}.${b64(p)}.ky`;

const MAU = [
  ['tài khoản thật có claim', tok({ sub: 7, loai: 'nguoi-dung', email: 'a@b.vn' }), 'nguoi-dung', '7'],
  ['thật, claim nhưng không có email', tok({ sub: '9', loai: 'nguoi-dung' }), 'nguoi-dung', '9'],
  ['thật, token cũ chưa có claim (email thường)', tok({ sub: 3, email: 'lan@x.vn' }), 'nguoi-dung', '3'],
  ['khách cũ (email @guest.local, chưa claim)', tok({ sub: 4, email: 'guest_0a1b2c3d-0000-4000-8000-000000000000@guest.local' }), 'khach', '4'],
  ['claim khác (loai: khach)', tok({ sub: 5, loai: 'khach', email: 'a@b.vn' }), 'khach', '5'],
  ['claim lạ thắng cả email thật', tok({ sub: 6, loai: 'admin', email: 'a@b.vn' }), 'khach', '6'],
  ['thiếu cả claim lẫn email', tok({ sub: 8 }), 'khach', '8'],
  ['payload không phải JSON', 'a.@@@.c', 'khach', null],
  ['không đủ ba phần', 'chi-mot-phan', 'khach', null],
  ['chuỗi rỗng', '', 'khach', null],
  ['null', null, 'khach', null],
];

function napVaiTroJs() {
  const w = { localStorage: globalThis.localStorage };
  const ctx = vm.createContext({ window: w, localStorage: globalThis.localStorage, atob: (s) => Buffer.from(s, 'base64').toString('binary'), JSON, String, RegExp, Object });
  vm.runInContext(readFileSync(join(FRONT, 'public', 'static', 'js', 'vai-tro.js'), 'utf8'), ctx);
  return w.PE_VAI_TRO;
}

test('vai-tro: bản TS đúng trên từng token mẫu (thật có claim, thật chưa claim, khách cũ, hỏng, rỗng)', () => {
  for (const [ten, t, vt, sub] of MAU) {
    assert.equal(vaiTroTuToken(t), vt, `TS: ${ten}`);
    assert.equal(subTuToken(t), sub, `TS sub: ${ten}`);
  }
});

test('vai-tro: bản JS cho trang tĩnh cho CÙNG kết quả với bản TS trên mọi token mẫu', () => {
  const js = napVaiTroJs();
  assert.ok(js && typeof js.vaiTro === 'function', 'vai-tro.js không gán window.PE_VAI_TRO');
  for (const [ten, t, vt, sub] of MAU) {
    assert.equal(js.vaiTro(t), vaiTroTuToken(t), `JS≠TS: ${ten}`);
    assert.equal(js.vaiTro(t), vt, `JS: ${ten}`);
    assert.equal(js.sub(t), sub, `JS sub: ${ten}`);
  }
});

test('vai-tro: không đối số thì đọc pe_access ở localStorage (cả hai bản); chưa có phiên là khách', () => {
  const js = napVaiTroJs();
  kho.clear();
  assert.equal(js.vaiTro(), 'khach');
  assert.equal(phien.vaiTro(), 'khach');
  assert.equal(phien.subHienTai(), null);
  kho.set('pe_access', MAU[0][1]);
  assert.equal(js.vaiTro(), 'nguoi-dung');
  assert.equal(phien.vaiTro(), 'nguoi-dung');
  assert.equal(phien.subHienTai(), '7');
  assert.equal(js.sub(), '7');
  kho.set('pe_access', MAU[3][1]);
  assert.equal(phien.vaiTro(), 'khach');
  assert.equal(phien.subHienTai(), null, 'khách không có "sub" để đặt tên ngăn lưu');
  kho.clear();
});
