import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const HERE = dirname(fileURLToPath(import.meta.url));
const FRONT = join(HERE, '..', '..');

const kho = new Map();
const ghi = [];
const ls = {
  getItem: (k) => (kho.has(k) ? kho.get(k) : null),
  setItem: (k, v) => { ghi.push(k); kho.set(k, String(v)); },
  removeItem: (k) => void kho.delete(k),
  key: (i) => [...kho.keys()][i] ?? null,
  get length() { return kho.size; },
};
const phienTam = new Map();
globalThis.window = { __PE_API_ORIGIN: 'http://api.test' };
globalThis.document = { cookie: '' };
Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true, writable: true });
Object.defineProperty(globalThis, 'sessionStorage', {
  value: { getItem: (k) => phienTam.get(k) ?? null, setItem: (k, v) => { ghi.push(`session:${k}`); phienTam.set(k, String(v)); }, removeItem: (k) => void phienTam.delete(k) },
  configurable: true, writable: true,
});

const khoMod = await import('../../src/lib/kho-hoc.ts');
const { khoHoc, khoHoSo, xoaBoNhoKhach, khoaCuConDu, nhanKhoaCu, lietKeKhoa } = khoMod;

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const tok = (p) => `${b64({ alg: 'HS256' })}.${b64(p)}.ky`;
const NGUOI = (sub) => tok({ sub, loai: 'nguoi-dung', email: `u${sub}@x.vn` });
const KHACH_CU = tok({ sub: 99, email: 'guest_0a1b2c3d-0000-4000-8000-000000000000@guest.local' });
const dangNhapLa = (sub) => (sub === null ? kho.delete('pe_access') : kho.set('pe_access', NGUOI(sub)));

beforeEach(() => { kho.clear(); phienTam.clear(); ghi.length = 0; xoaBoNhoKhach(); });

test('khách: ghi rồi đọc lại được trong phiên, nhưng KHÔNG chạm localStorage hay sessionStorage', () => {
  khoHoc.setItem('pe_ide_code', 'print(1)');
  khoHoc.setItem('pe-du-an:1', '{}');
  assert.equal(khoHoc.getItem('pe_ide_code'), 'print(1)');
  khoHoc.removeItem('pe-du-an:1');
  assert.equal(khoHoc.getItem('pe-du-an:1'), null);
  assert.deepEqual(ghi, [], 'khách mà đã ghi xuống kho của trình duyệt');
  assert.equal(kho.size, 0);
});

test('khách còn giữ phiên tài khoản khách CŨ vẫn là khách: không ghi gì', () => {
  kho.set('pe_access', KHACH_CU);
  khoHoc.setItem('pe_ide_code', 'x');
  assert.deepEqual(ghi, []);
  assert.equal(khoHoc.getItem('pe_ide_code'), 'x');
});

test('khách KHÔNG đọc khoá cũ không chủ nằm sẵn ở máy', () => {
  kho.set('pe_ide_code', 'mã của ai đó');
  assert.equal(khoHoc.getItem('pe_ide_code'), null);
});

test('người dùng: ghi vào khoá có hậu tố :u<sub>, không ghi khoá trần', () => {
  dangNhapLa(7);
  khoHoc.setItem('pe_ide_code', 'a = 1');
  assert.deepEqual(ghi, ['pe_ide_code:u7']);
  assert.equal(kho.get('pe_ide_code:u7'), 'a = 1');
  assert.ok(!kho.has('pe_ide_code'));
  assert.equal(khoHoc.getItem('pe_ide_code'), 'a = 1');
});

test('hai tài khoản trên CÙNG trình duyệt không thấy dữ liệu của nhau; đăng xuất thì về khách và không thấy cả hai', () => {
  dangNhapLa(7);
  khoHoc.setItem('pe-laptop-proj-v1', 'của 7');
  dangNhapLa(8);
  assert.equal(khoHoc.getItem('pe-laptop-proj-v1'), null, 'người 8 thấy dữ liệu người 7');
  khoHoc.setItem('pe-laptop-proj-v1', 'của 8');
  dangNhapLa(7);
  assert.equal(khoHoc.getItem('pe-laptop-proj-v1'), 'của 7');
  dangNhapLa(null);
  assert.equal(khoHoc.getItem('pe-laptop-proj-v1'), null, 'khách thấy dữ liệu người dùng');
  dangNhapLa(7);
  khoHoc.removeItem('pe-laptop-proj-v1');
  assert.equal(kho.has('pe-laptop-proj-v1:u7'), false);
  assert.equal(kho.get('pe-laptop-proj-v1:u8'), 'của 8', 'xoá của 7 làm mất của 8');
});

test('lietKeKhoa chỉ liệt kê khoá của người đang đăng nhập', () => {
  dangNhapLa(7);
  khoHoc.setItem('pe-du-an:a', '1');
  dangNhapLa(8);
  khoHoc.setItem('pe-du-an:b', '1');
  assert.deepEqual(lietKeKhoa('pe-du-an:'), ['pe-du-an:b']);
  dangNhapLa(null);
  assert.deepEqual(lietKeKhoa('pe-du-an:'), []);
});

test('kho-hoc.js (trang tĩnh) cùng khuôn khoá với kho-hoc.ts trên cùng chuỗi thao tác', () => {
  const w = { localStorage: ls };
  const ctx = vm.createContext({ window: w, localStorage: ls, atob: (s) => Buffer.from(s, 'base64').toString('binary'), JSON, String, RegExp, Object });
  for (const f of ['vai-tro.js', 'kho-hoc.js']) vm.runInContext(readFileSync(join(FRONT, 'public', 'static', 'js', f), 'utf8'), ctx);
  const PE = w.PE_KHO;
  PE.ghi('pe-laptop-proj-v1', 'k');
  assert.equal(PE.doc('pe-laptop-proj-v1'), 'k');
  assert.deepEqual(ghi, []);
  dangNhapLa(7);
  PE.ghi('pe-laptop-proj-v1', 'từ JS');
  assert.equal(khoHoc.getItem('pe-laptop-proj-v1'), 'từ JS');
  khoHoc.setItem('pe-laptop-proj-v1', 'từ TS');
  assert.equal(PE.doc('pe-laptop-proj-v1'), 'từ TS');
  assert.ok(kho.has('pe-laptop-proj-v1:u7'));
  dangNhapLa(8);
  assert.equal(PE.doc('pe-laptop-proj-v1'), null);
  PE.xoa('pe-laptop-proj-v1');
  dangNhapLa(7);
  assert.equal(PE.doc('pe-laptop-proj-v1'), 'từ TS', 'JS xoá nhầm ngăn của người khác');
});

test('khoá cũ không chủ: nhận về thì chép sang :u<sub> rồi xoá khoá cũ', () => {
  kho.set('pe_ide_code', 'cũ');
  kho.set('pe-du-an:1', 'dự án');
  kho.set('pe-studio-lesson-v1:-1:database:3', 'nháp tĩnh');
  kho.set('pe-studio-lesson-v1:7:python_advanced:3', 'nháp python: đã có chủ, không đụng');
  kho.set('pe-doc-done:database', '[1]');
  kho.set('quanmay.v1', 'của Quán Mây: không đụng');
  assert.equal(khoaCuConDu().length, 4);
  dangNhapLa(7);
  const kq = nhanKhoaCu('7');
  assert.deepEqual(kq, { chuyen: 4, giuCaHai: 0 });
  assert.equal(kho.get('pe_ide_code:u7'), 'cũ');
  assert.equal(kho.has('pe_ide_code'), false);
  assert.equal(kho.get('pe-studio-lesson-v1:-1:database:3:u7'), 'nháp tĩnh');
  assert.equal(kho.get('quanmay.v1'), 'của Quán Mây: không đụng');
  assert.equal(kho.get('pe-studio-lesson-v1:7:python_advanced:3'), 'nháp python: đã có chủ, không đụng');
  assert.deepEqual(khoaCuConDu(), [], 'sau khi nhận không còn khoá cũ');
});

test('khoá cũ không chủ: KHÔNG ghi đè ngăn đã có dữ liệu — giữ cả hai và đếm vào giuCaHai', () => {
  kho.set('pe_ide_code', 'bản cũ');
  kho.set('pe_ide_code:u7', 'bản của tôi');
  kho.set('pe-du-an:1', 'dự án cũ');
  dangNhapLa(7);
  const kq = nhanKhoaCu('7');
  assert.deepEqual(kq, { chuyen: 1, giuCaHai: 1 });
  assert.equal(kho.get('pe_ide_code:u7'), 'bản của tôi', 'bị ghi đè');
  assert.equal(kho.get('pe_ide_code'), 'bản cũ', 'khoá cũ phải còn để không mất dữ liệu');
});

test('khoá đã tách ngăn không bị coi là khoá cũ', () => {
  kho.set('pe_ide_code:u7', 'x');
  kho.set('pe-du-an:1:u7', 'y');
  assert.deepEqual(khoaCuConDu(), []);
});

test('hồ sơ người học (khảo sát, hỏi nhanh, lộ trình, Đấu trường, dự án nhỏ): khách chỉ ở bộ nhớ trang, không đọc thứ người khác để lại', () => {
  const NGAN = ['pe-ho-so-v1', 'pe-hoi-nhanh-v1', 'pe-lo-trinh:cua-ban', 'pe-dau-truong-v1', 'pe-khao-sat-vua-lam', 'pe-du-an:gio-hoc'];
  for (const k of [...NGAN, 'pe-ho-so-v1:u7']) kho.set(k, 'của người trước');
  for (const k of NGAN) {
    assert.equal(khoHoSo.getItem(k), null, `khách đọc được ${k} có sẵn trên máy`);
    khoHoSo.setItem(k, 'mới');
    assert.equal(khoHoSo.getItem(k), 'mới');
  }
  assert.deepEqual(ghi, [], 'khách mà đã ghi xuống kho của trình duyệt');
  assert.deepEqual(Array.from({ length: khoHoSo.length }, (_, i) => khoHoSo.key(i)), NGAN, 'khách liệt kê ra khoá của trình duyệt');
  dangNhapLa(7);
  assert.equal(khoHoSo.getItem('pe-ho-so-v1'), 'mới', 'vừa đăng nhập mà mất câu trả lời lúc còn là khách');
  khoHoSo.setItem('pe-ho-so-v1:u7', 'của 7');
  assert.deepEqual(ghi, ['pe-ho-so-v1:u7']);
  assert.equal(kho.get('pe-ho-so-v1'), 'của người trước');
  khoHoSo.removeItem('pe-ho-so-v1');
  assert.equal(khoHoSo.getItem('pe-ho-so-v1'), null);
  assert.equal(kho.get('pe-ho-so-v1'), 'của người trước', 'xoá ngăn khách mà xoá luôn dữ liệu cũ chưa hỏi chủ');
});
