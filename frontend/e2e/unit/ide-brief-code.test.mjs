import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

import {
  chayDuocTrongIde,
  ideCodeChoDeBai,
} from '../../src/lib/ide-brief-code.ts';

const DIR = new URL('../../../scripts/pe-v4/out-advanced/lessons/', import.meta.url);
const BAI = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => {
    const raw = JSON.parse(readFileSync(new URL(f, DIR), 'utf8'));
    const c = raw.content_json ?? raw;
    return { ma: raw.lesson_code ?? c.lesson_code ?? f, c };
  });

test('đủ 48 bài để kết luận có nghĩa', () => {
  assert.equal(BAI.length, 48);
});

test('KHÔNG gửi brief.code — bản rút gọn chạy ra ô trống', () => {
  const p01 = BAI.find((b) => b.ma === 'P01');
  assert.ok(p01, 'không thấy bài P01');
  const gui = ideCodeChoDeBai(p01.c);
  assert.ok(gui, 'P01 phải có mã gửi đi');
  assert.notEqual(gui, p01.c.step_1.brief.code);
  assert.ok(gui.includes('def count_processes(table, program):'));
  assert.ok(gui.includes('(410, 305, "python")'), 'thiếu dữ liệu mẫu thật');
  assert.ok(gui.includes("if __name__ ==") , 'thiếu khối __main__ nên chạy không in gì');
});

test('kèm chú thích nói rõ cần in ra gì, lấy từ bộ test chấm bài', () => {
  const p01 = BAI.find((b) => b.ma === 'P01');
  const gui = ideCodeChoDeBai(p01.c);
  const ca = p01.c.step_4.tests[0];
  assert.ok(gui.startsWith('# Thử ngay:'));
  assert.ok(gui.includes(`${ca.call}  →  ${ca.expect}`), 'không thấy ca kiểm tra đầu tiên');
});

test('bài cần thư viện WASM không có thì KHÔNG hiện nút', () => {
  const chet = [];
  for (const { ma, c } of BAI) {
    const starter = c.step_4?.starterCode ?? '';
    const canThuVienThieu =
      /^\s*(?:import|from)\s+(tkinter|_studio|threading|multiprocessing|subprocess)\b/m.test(starter);
    if (canThuVienThieu && ideCodeChoDeBai(c) !== null) chet.push(ma);
  }
  assert.deepEqual(chet, [], `những bài này sẽ gửi code nổ ngay dòng import: ${chet.join(', ')}`);
});

test('bài vẽ biểu đồ NAY hiện nút — Pyodide của /ide có matplotlib', () => {
  const veBieuDo = BAI.filter(({ c }) =>
    /^\s*(?:import|from)\s+matplotlib\b/m.test(c.step_4?.starterCode ?? ''));
  assert.ok(veBieuDo.length >= 8, `chỉ thấy ${veBieuDo.length} bài matplotlib`);
  const matNut = veBieuDo.filter(({ c }) => ideCodeChoDeBai(c) === null).map((b) => b.ma);
  for (const ma of matNut) {
    const starter = BAI.find((x) => x.ma === ma).c.step_4.starterCode;
    assert.ok(
      /^\s*(?:import|from)\s+(tkinter|_studio|threading|multiprocessing|subprocess)\b/m.test(starter),
      `${ma} mất nút mà không phải vì thư viện WASM thiếu — matplotlib không còn là lý do chặn`,
    );
  }
});

test('bài process/thread KHÔNG còn nút — trong WASM chúng nổ', () => {
  for (const ma of ['T01', 'P07', 'P02']) {
    const b = BAI.find((x) => x.ma === ma);
    assert.ok(b, `không thấy bài ${ma}`);
    assert.equal(ideCodeChoDeBai(b.c), null, `${ma} vẫn còn nút`);
  }
  const p01 = BAI.find((x) => x.ma === 'P01');
  assert.ok(ideCodeChoDeBai(p01.c), 'P01 chỉ import os — không được chặn lây');
});

test('chayDuocTrongIde: bắt theo dòng import, không bắt theo chữ trong chú thích', () => {
  assert.equal(chayDuocTrongIde('from tkinter import Tk'), false);
  assert.equal(chayDuocTrongIde('x = 1\nimport threading'), false);
  assert.equal(chayDuocTrongIde('import multiprocessing'), false);
  assert.equal(chayDuocTrongIde('import subprocess'), false);
  assert.equal(chayDuocTrongIde('import matplotlib.pyplot as plt'), true);
  assert.equal(chayDuocTrongIde('x = 1\nimport matplotlib'), true);
  assert.equal(chayDuocTrongIde('# tkinter dựng cửa sổ\nprint(1)'), true);
  assert.equal(chayDuocTrongIde('ten = "tkinter"\nprint(ten)'), true);
  assert.equal(chayDuocTrongIde(''), false);
  assert.equal(chayDuocTrongIde(undefined), false);
});

test('bài không có starterCode thì trả null, không ném lỗi', () => {
  assert.equal(ideCodeChoDeBai(null), null);
  assert.equal(ideCodeChoDeBai({}), null);
  assert.equal(ideCodeChoDeBai({ step_4: {} }), null);
});

test('mã gửi đi vẫn vừa trần bàn giao của mọi bài còn hiện nút', async () => {
  const { ideCodeHref } = await import('../../src/lib/ide-handoff.ts');
  for (const { ma, c } of BAI) {
    const gui = ideCodeChoDeBai(c);
    if (!gui) continue;
    assert.ok(ideCodeHref(gui), `${ma}: mã quá dài, nút sẽ im lặng biến mất`);
  }
});

const DO_DUOC_LA_CHET_VI_THU_VIEN = [
  'G01', 'G02', 'G03', 'G04', 'G05', 'G06', 'R02',
  'T01', 'T02', 'T03', 'T05', 'T06',
  'P07',
  'P02', 'P04', 'P05', 'P06',
];
const DO_DUOC_LA_CHET_VI_THIEU_FILE = ['PD03', 'PD08', 'PD09'];
const DO_DUOC_LA_VE_BIEU_DO_CHAY_DUOC = [
  'X04', 'X05', 'M01', 'M02', 'M03', 'M04', 'M05', 'M06', 'DA01', 'DA02',
];

test('mọi bài ĐO ĐƯỢC là chết vì thiếu thư viện đều KHÔNG hiện nút', () => {
  const sai = DO_DUOC_LA_CHET_VI_THIEU_FILE.length ? [] : [];
  for (const ma of DO_DUOC_LA_CHET_VI_THU_VIEN) {
    const b = BAI.find((x) => x.ma === ma);
    assert.ok(b, `không thấy bài ${ma}`);
    if (ideCodeChoDeBai(b.c) !== null) sai.push(ma);
  }
  assert.deepEqual(sai, [], `sẽ gửi code chết: ${sai.join(', ')}`);
});

test('ba bài thiếu file được VÁ bằng đoạn tự tạo file, không bị giấu nút', () => {
  for (const ma of DO_DUOC_LA_CHET_VI_THIEU_FILE) {
    const b = BAI.find((x) => x.ma === ma);
    const gui = ideCodeChoDeBai(b.c);
    assert.ok(gui, `${ma} mất nút — lẽ ra phải vá được`);
    assert.ok(gui.includes('write_text('), `${ma} thiếu đoạn tạo file`);
    assert.ok(gui.includes('sales.csv'), `${ma} không tạo đúng file bài cần`);
    assert.ok(gui.includes('newline=""'), `${ma} để Python tự dịch dòng, hỏng dữ liệu CRLF`);
    assert.ok(gui.includes('_os.chdir(_tf.mkdtemp())'), `${ma} ghi file vào nơi không ghi được`);
  }
});

test('số bài còn nút khớp số ĐO ĐƯỢC là chạy được, cộng ba bài vừa vá', () => {
  const conNut = BAI.filter((b) => ideCodeChoDeBai(b.c) !== null).map((b) => b.ma);
  assert.equal(conNut.length, 31, `đang có ${conNut.length} bài còn nút: ${conNut.join(', ')}`);
  for (const ma of DO_DUOC_LA_CHET_VI_THU_VIEN) {
    assert.ok(!conNut.includes(ma), `${ma} không được có nút`);
  }
  for (const ma of DO_DUOC_LA_VE_BIEU_DO_CHAY_DUOC) {
    assert.ok(conNut.includes(ma), `${ma} vẽ biểu đồ và nay chạy được — phải có nút`);
  }
});

