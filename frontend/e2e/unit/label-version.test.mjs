import { strict as assert } from 'node:assert';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const GOC = fileURLToPath(new URL('../../src/', import.meta.url));

function moiFileNguon(dir = GOC, ra = []) {
  for (const ten of readdirSync(dir)) {
    const duong = join(dir, ten);
    if (statSync(duong).isDirectory()) moiFileNguon(duong, ra);
    else if (/\.(ts|tsx)$/.test(ten)) ra.push(duong);
  }
  return ra;
}

function boChuThich(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\r/g, '')
    .split('\n')
    .map((d) => d.replace(/\/\/.*$/, ''))
    .join('\n');
}

test('không nhãn nào ghi cứng số phiên bản Python', () => {
  const pham = [];
  for (const duong of moiFileNguon()) {
    const sach = boChuThich(readFileSync(duong, 'utf8'));
    sach.split('\n').forEach((dong, i) => {
      if (/C?Python \d+\.\d+/.test(dong)) {
        pham.push(`${duong.slice(GOC.length)}:${i + 1}  ${dong.trim().slice(0, 90)}`);
      }
    });
  }
  assert.deepEqual(
    pham, [],
    'nhãn ghi cứng số phiên bản — số thật đến từ runtimeStatus, nhãn mặc định đừng ghi số:\n  '
      + pham.join('\n  '),
  );
});

test('ô soạn mã của bài học hứa chạy ĐÚNG tên file nó đang hiện', () => {
  const src = readFileSync(
    new URL('../../src/components/lesson-chrome/exercises/SandboxEditor.tsx', import.meta.url),
    'utf8',
  );
  const cho = /placeholder=\{?[`'"]Bấm "Chạy thử"[^`'"]*/.exec(src);
  assert.ok(cho, 'không tìm thấy placeholder của ô kết quả');
  assert.ok(
    /\$\{filename\}/.test(cho[0]),
    `placeholder phải dùng \${filename}, đang là: ${cho[0].slice(0, 90)}`,
  );
});

test('mo ta cua /ide va trang bai hoc khong noi sai (may chu, so bai ghi cung)', () => {
  const doc = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8').replace(/\r/g, '');
  const ide = doc('../../src/app/ide/page.tsx');
  const moTaIde = /description:\s*'([^']*)'/.exec(ide);
  assert.ok(moTaIde, 'ide/page.tsx không còn khai description kiểu chuỗi đơn');
  assert.ok(!/máy chủ|sandbox/i.test(moTaIde[1]), 'mô tả /ide còn nói máy chủ/sandbox: ' + moTaIde[1]);
  const bai = doc('../../src/app/(standalone)/lesson/python_advanced/page.tsx');
  const khoiMoTa = bai.slice(bai.indexOf('description:'), bai.indexOf('};', bai.indexOf('description:')));
  assert.ok(khoiMoTa.length > 40, 'không bóc được khối description của trang bài học');
  assert.ok(!/\b1\d\d bài/.test(khoiMoTa), 'mô tả trang bài học ghi cứng số bài, phải lấy từ catalog: ' + khoiMoTa.slice(0, 80));
  assert.ok(/findCourse\(/.test(khoiMoTa), 'mô tả trang bài học phải lấy số bài từ findCourse (catalog.ts)');
});
