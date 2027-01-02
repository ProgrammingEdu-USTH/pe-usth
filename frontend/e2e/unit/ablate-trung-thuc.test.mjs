import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const { docSoDo, chayMot } = await import(
  new URL('../../../scripts/ablate.mjs', import.meta.url).href
);

function thuMucTam() {
  return mkdtempSync(join(tmpdir(), 'ablate-'));
}

test('docSoDo: đọc được jest', () => {
  const k = docSoDo('Tests:       2 failed, 6 passed, 8 total\n');
  assert.deepEqual({ do: k.do, tong: k.tong }, { do: 2, tong: 8 });
  const xanh = docSoDo('Tests:       22 passed, 22 total\n');
  assert.deepEqual({ do: xanh.do, tong: xanh.tong }, { do: 0, tong: 22 });
});

test('docSoDo: đọc được node --test (hai dòng riêng cho tổng và số trượt)', () => {
  const ra = 'ℹ tests 602\nℹ suites 0\nℹ pass 601\nℹ fail 1\n';
  const k = docSoDo(ra);
  assert.deepEqual({ do: k.do, tong: k.tong }, { do: 1, tong: 602 });
});

test('docSoDo: "Tests: 0 total" trả null, KHÔNG trả 0', () => {
  assert.equal(docSoDo('Test Suites: 1 failed, 1 total\nTests:       0 total\n'), null);
  assert.equal(docSoDo('ℹ tests 0\nℹ fail 0\n'), null);
});

test('docSoDo: đọc được năm khuôn của bộ kiểm NỘI DUNG', () => {
  const ca = [
    ['check_vanphong.py', '179 bài · 112 thuật ngữ · 77 lỗi · 401 cảnh báo', 179, 77],
    ['check.py', '179 bài · 0 lỗi · 0 cảnh báo (strict: cảnh báo tính là lỗi)', 179, 0],
    ['check-pyodide.mjs', '154 bài · 420 đoạn code · 154 đạt · 2 hỏng · 37.6s', 420, 2],
    ['check-practice.mjs', '143 bài tự làm · 480 ca chấm · 477 đạt · 14.7 s', 480, 3],
    ['ratchet văn phong', 'Đối chiếu sổ: 18 luật · 179 bài · 3 lỗi', 179, 3],
  ];
  for (const [bo, ra, tong, so] of ca) {
    const k = docSoDo(ra);
    assert.ok(k, `không đọc được khuôn ${bo}`);
    assert.deepEqual({ bo: k.bo, tong: k.tong, do: k.do }, { bo, tong, do: so });
  }
});

test('docSoDo: `Đối chiếu sổ` THẮNG dòng tổng mặc định khi có cả hai', () => {
  const ra = '179 bài · 112 thuật ngữ · 77 lỗi · 401 cảnh báo\n\n'
    + 'Đối chiếu sổ: 18 luật · 179 bài · 0 lỗi\n';
  const k = docSoDo(ra);
  assert.equal(k.bo, 'ratchet văn phong');
  assert.equal(k.do, 0);
});

test('docSoDo: số kiểu Việt (dấu cách ngăn nhóm nghìn) không thành NaN', () => {
  const k = docSoDo(`1 234 bài · 50 thuật ngữ · 2 715 lỗi · 9 cảnh báo`);
  assert.deepEqual({ tong: k.tong, do: k.do }, { tong: 1234, do: 2715 });
});

test('docSoDo: khuôn `N lỗi` trần trả tong=null, KHÔNG trả một con số bịa', () => {
  for (const [ra, so] of [
    ['0 lỗi\n', 0],
    ['17 tính năng · 14 có đường tới · 3 còn tối · 0 lỗi\n', 0],
    ['Tài nguyên chết: 2 mục · 2 khai giữ · 0 chưa khai (0 KB)\n\n1 lỗi\n', 1],
  ]) {
    const k = docSoDo(ra);
    assert.ok(k, `không đọc được ${JSON.stringify(ra)}`);
    assert.equal(k.bo, 'cổng .mjs');
    assert.equal(k.tong, null);
    assert.equal(k.do, so);
  }
  assert.equal(docSoDo('LỖI: L8: lỗi TĂNG 21 → 22. Văn phong xấu đi.\n'), null);
});

test('docSoDo: HAI dòng cùng khớp một khuôn là MƠ HỒ → null', () => {
  const ra = '179 bài · 0 lỗi · 0 cảnh báo\n180 bài · 5 lỗi · 1 cảnh báo\n';
  assert.equal(docSoDo(ra), null);
});

test('chayMot: GIEO VÔ HIỆU (seed giống nguyên bản) là DỪNG, không phải "0 đỏ"', () => {
  const d = thuMucTam();
  const tep = join(d, 'a.txt');
  writeFileSync(tep, 'alpha\n');
  try {
    assert.throws(
      () => chayMot({ tep, cu: 'alpha', moi: 'alpha', lenh: 'echo Tests: 1 total' }),
      (e) => {
        assert.match(e.message, /GIEO VÔ HIỆU/);
        assert.match(e.message, /KHÔNG phải "0 đỏ"/);
        return true;
      },
    );
    assert.equal(readFileSync(tep, 'utf8'), 'alpha\n');
  } finally {
    rmSync(d, { recursive: true, force: true });
  }
});

test('chayMot: khuôn không-có-tổng + lệnh TỰ NÓI NGƯỢC → DỪNG', () => {
  const d = thuMucTam();
  const tep = join(d, 'a.txt');
  writeFileSync(tep, 'alpha\n');
  try {
    assert.throws(
      () => chayMot({ tep, cu: 'alpha', moi: 'beta', lenh: 'echo 0 lỗi && exit 1' }),
      (e) => {
        assert.match(e.message, /TỰ NÓI NGƯỢC/);
        assert.match(e.message, /KHÔNG phải "0 đỏ"/);
        return true;
      },
    );
    const k = chayMot({ tep, cu: 'alpha', moi: 'beta', lenh: 'echo 0 lỗi' });
    assert.deepEqual({ tong: k.tong, do: k.do }, { tong: null, do: 0 });
  } finally {
    rmSync(d, { recursive: true, force: true });
  }
});

test('chayMot: khuôn CÓ TỔNG cũng phải khớp mã thoát — cách THỨ NĂM "0 đỏ" nói dối', () => {
  const d = thuMucTam();
  const tep = join(d, 'a.txt');
  writeFileSync(tep, 'alpha\n');
  try {
    assert.throws(
      () => chayMot({
        tep,
        cu: 'alpha',
        moi: 'beta',
        lenh: 'echo Đối chiếu sổ: 18 luật · 179 bài · 0 lỗi && exit 1',
      }),
      (e) => {
        assert.match(e.message, /TỰ NÓI NGƯỢC/);
        assert.match(e.message, /KHÔNG phải "0 đỏ"/);
        assert.match(e.message, /cổng TRONG/);
        return true;
      },
    );
    const k = chayMot({
      tep,
      cu: 'alpha',
      moi: 'beta',
      lenh: 'echo Đối chiếu sổ: 18 luật · 179 bài · 0 lỗi',
    });
    assert.deepEqual({ tong: k.tong, do: k.do }, { tong: 179, do: 0 });
    const x = chayMot({
      tep,
      cu: 'alpha',
      moi: 'beta',
      lenh: 'echo Đối chiếu sổ: 18 luật · 179 bài · 3 lỗi && exit 1',
    });
    assert.deepEqual({ tong: x.tong, do: x.do }, { tong: 179, do: 3 });
  } finally {
    rmSync(d, { recursive: true, force: true });
  }
});

test('docSoDo: đầu ra không có dòng tổng kết trả null', () => {
  assert.equal(docSoDo(''), null);
  assert.equal(docSoDo('error TS1005: expected\n'), null);
  assert.equal(docSoDo('bất kỳ chữ gì không phải dòng tổng kết'), null);
});

test('chayMot: seed khớp 0 chỗ là DỪNG, không phải "0 đỏ"', () => {
  const d = thuMucTam();
  const tep = join(d, 'a.txt');
  writeFileSync(tep, 'alpha\n');
  try {
    assert.throws(
      () => chayMot({ tep, cu: 'KHONG-CO', moi: 'x', lenh: 'echo Tests: 1 total' }),
      /GIEO TRƯỢT.*khớp 0 chỗ/s,
    );
    assert.equal(readFileSync(tep, 'utf8'), 'alpha\n');
  } finally {
    rmSync(d, { recursive: true, force: true });
  }
});

test('chayMot: seed khớp NHIỀU chỗ cũng là DỪNG', () => {
  const d = thuMucTam();
  const tep = join(d, 'a.txt');
  writeFileSync(tep, 'x\nx\n');
  try {
    assert.throws(
      () => chayMot({ tep, cu: 'x', moi: 'y', lenh: 'echo Tests: 1 total' }),
      /GIEO TRƯỢT.*khớp 2 chỗ/s,
    );
  } finally {
    rmSync(d, { recursive: true, force: true });
  }
});

test('chayMot: lệnh không in dòng tổng kết → DỪNG kèm đầu ra, không phải 0 đỏ', () => {
  const d = thuMucTam();
  const tep = join(d, 'a.txt');
  writeFileSync(tep, 'alpha\n');
  try {
    assert.throws(
      () => chayMot({ tep, cu: 'alpha', moi: 'beta', lenh: 'echo error TS1005: Identifier expected' }),
      (e) => {
        assert.match(e.message, /KHÔNG ĐỌC ĐƯỢC SỐ CA/);
        assert.match(e.message, /KHÔNG phải "0 đỏ"/);
        assert.match(e.message, /TS1005/);
        return true;
      },
    );
    assert.equal(readFileSync(tep, 'utf8'), 'alpha\n', 'tệp phải được phục hồi');
  } finally {
    rmSync(d, { recursive: true, force: true });
  }
});

test('chayMot: đọc được số thật, và PHỤC HỒI tệp', () => {
  const d = thuMucTam();
  const tep = join(d, 'a.txt');
  writeFileSync(tep, 'alpha\n');
  try {
    const k = chayMot({
      tep,
      cu: 'alpha',
      moi: 'beta',
      lenh: 'echo Tests:       3 failed, 5 passed, 8 total && exit 1',
    });
    assert.deepEqual({ do: k.do, tong: k.tong }, { do: 3, tong: 8 });
    assert.equal(readFileSync(tep, 'utf8'), 'alpha\n');
  } finally {
    rmSync(d, { recursive: true, force: true });
  }
});

test('chayMot: LỆNH NÉM giữa lúc tệp còn seed → vẫn phục hồi', () => {
  const d = thuMucTam();
  const tep = join(d, 'a.txt');
  writeFileSync(tep, 'alpha\n');
  try {
    assert.throws(
      () => chayMot({ tep, cu: 'alpha', moi: 'beta', lenh: `echo ${String.fromCharCode(0)}` }),
      /ERR_INVALID_ARG_VALUE|null bytes/i,
    );
    assert.equal(
      readFileSync(tep, 'utf8'),
      'alpha\n',
      'tệp phải được phục hồi kể cả khi chính lệnh ném',
    );
  } finally {
    rmSync(d, { recursive: true, force: true });
  }
});

test('chayMot: seed đi qua TỆP, nên dấu gạch chéo ngược không bị đếm sai', () => {
  const d = thuMucTam();
  const tep = join(d, 'a.ts');
  const cuTep = join(d, 'cu.txt');
  const moiTep = join(d, 'moi.txt');
  const than = `const s = 'a${String.fromCharCode(92)}nb';\n`;
  writeFileSync(tep, than);
  writeFileSync(cuTep, `'a${String.fromCharCode(92)}nb'`);
  writeFileSync(moiTep, "'khac'");
  try {
    const k = chayMot({
      tep,
      'cu-tep': cuTep,
      'moi-tep': moiTep,
      lenh: 'echo Tests:       1 failed, 1 total && exit 1',
    });
    assert.equal(k.do, 1);
    assert.equal(readFileSync(tep, 'utf8'), than);
  } finally {
    rmSync(d, { recursive: true, force: true });
  }
});
