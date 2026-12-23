/**
 * Màn "Thử 90 giây" (/thu-90-giay, 24/12/2026). Lời hứa của màn là một câu: một lần làm sai đổi ba chỗ trên web, sửa xong thì
 * chúng trở lại. Ba ô đó do đúng hàm của Góc học, Đấu trường và Kệ cúp tính ra, nên ca ở đây đỏ khi một trong ba phần đổi luật
 * làm màn trình diễn thôi đúng. Phần chạy Python thật và ngắt mạng nằm ở `e2e/thu-90-giay.spec.ts`.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import * as chonDe from '../../public/goc-hoc/may-tinh/arena/chon-de.js';
import { DE } from '../../public/goc-hoc/may-tinh/arena/de-theo-bai.js';
import { PHAN_CO_CUP } from '../../src/lib/cup.ts';
import { NUT_THEO_ID, baiCuaNut, hocPhanPython } from '../../src/lib/lo-trinh/tong.ts';
import { baGoiY, CHO_SAI, ghiThu, MA_DE, MA_SAI, soDoi } from '../../src/lib/thu-90-giay/hoc-vien-mau.ts';

const doc = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const gt = { python_advanced: { module: hocPhanPython(JSON.parse(doc('src/lib/curricula.json')).CURRICULA.python_advanced.modules) } };
const bai = Object.fromEntries(PHAN_CO_CUP.map((id) => [id, baiCuaNut(NUT_THEO_ID[id], gt)]));
const LUC = 1766500000000;
const goiY = (dong) => baGoiY(dong, chonDe, bai, LUC);
const de = DE.find((d) => d.ma === MA_DE);

test('một lần làm sai đổi cả ba chỗ và chỗ nào cũng nói về đúng bài đó; sửa xong thì cả ba trở lại', () => {
  const truoc = goiY(null);
  const sai = ghiThu(null, false, LUC);
  const vuong = goiY(sai);
  const xong = goiY(ghiThu(sai, true, LUC + 1));
  assert.deepEqual(truoc.map((o) => o.noi), ['goc-hoc', 'dau-truong', 'cup']);
  for (const o of [...truoc, ...vuong]) assert.ok(o.viec.length > 5 && o.lyDo.length > 10, JSON.stringify(o));
  assert.equal(soDoi(truoc, vuong), 3);
  const ten = 'For, range và biến tích lũy';
  assert.ok(vuong[0].viec.includes(ten) && vuong[2].viec.includes(ten), JSON.stringify(vuong));
  assert.equal(vuong[1].viec, `Đề “${de.ten}”`);
  assert.equal(vuong[1].lyDo, 'Lần trước bạn chưa xong đề này.', 'Đấu trường phải thấy đúng dòng sổ của đề này');
  assert.deepEqual(xong, truoc);
});

test('mã sai trên màn là bản sai đã khai của đề, và nút "Sửa giúp" ra đúng lời giải mẫu', () => {
  assert.equal(de.loi.find((l) => l.ma === 'moc-thua').code, MA_SAI);
  assert.equal(MA_SAI.replace(CHO_SAI.cu, CHO_SAI.moi), de.giai);
  assert.equal(de.vao[0].ten, 'den');
  assert.match(de.de, /hơn 15 phút là trễ/, 'câu đề viết lại trên màn phải cùng nghĩa với đề');
});

test('sổ tạm ghi giống hệt sổ thật của Đấu trường sau mọi chuỗi đúng sai', async () => {
  const o = new Map();
  globalThis.localStorage = { getItem: (k) => o.get(k) ?? null, setItem: (k, v) => o.set(k, v), removeItem: (k) => o.delete(k) };
  try {
    const { docSo, ghi, ketQuaCua } = await import('../../public/goc-hoc/may-tinh/arena/nhat-ky.js');
    for (let m = 0; m < 16; m++) {
      o.clear();
      let cua = null;
      for (let i = 0; i < 4; i++) {
        const dat = Boolean(m & (1 << i));
        ghi(`viet/${MA_DE}`, ketQuaCua({ xong: dat, soLanSai: dat ? 0 : 1, goiY: false }), LUC + i);
        cua = ghiThu(cua, dat, LUC + i);
        assert.deepEqual(cua, docSo().muc[`viet/${MA_DE}`], `chuỗi ${m.toString(2)} bước ${i}`);
      }
    }
  } finally { delete globalThis.localStorage; }
});

test('màn nói rõ đây là học viên mẫu, không đọc ghi máy và không gọi máy chủ', () => {
  const nguon = ['src/components/thu-90-giay/Thu90GiayView.tsx', 'src/lib/thu-90-giay/hoc-vien-mau.ts', 'src/lib/thu-90-giay/may-cham.ts'].map(doc).join('\n');
  const ma = nguon.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(ma, /localStorage|sessionStorage|fetch\(|apiFetch|docHoSo|khoMay|logEvent/);
  assert.match(nguon, /học viên mẫu do nhóm dựng<\/b>, không phải người thật/);
  assert.match(doc('src/components/lo-trinh/DuAnView.tsx'), /href="\/thu-90-giay"/, 'phải có đường tới màn này');
});
