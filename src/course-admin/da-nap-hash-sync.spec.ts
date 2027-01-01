import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fingerprint } from './lesson-content-update';

const CONG = join(__dirname, '..', '..', 'scripts', 'check-da-nap.mjs');
const nguonCong = readFileSync(CONG, 'utf8');

function trich(ten: string): string {
  const i = nguonCong.indexOf('const ' + ten + ' =');
  if (i < 0)
    throw new Error('không tìm thấy ' + ten + ' trong check-da-nap.mjs');
  const dauMui = nguonCong.indexOf('=>', i);
  const sauMui = nguonCong.slice(dauMui + 2).trimStart();
  const het = sauMui.startsWith('{')
    ? nguonCong.indexOf('\n};', i) + 3
    : nguonCong.indexOf(';\n', i) + 1;
  if (het < 3) throw new Error('không cắt được khai báo ' + ten);
  return nguonCong.slice(i, het);
}

/* eslint-disable @typescript-eslint/no-implied-eval, @typescript-eslint/no-unsafe-call */
const dauVanCuaCong = new Function(
  'createHash',
  trich('sapKhoa') + '\n' + trich('dauVan') + '\n' + 'return dauVan;',
)(createHash) as (v: unknown) => string;
/* eslint-enable @typescript-eslint/no-implied-eval, @typescript-eslint/no-unsafe-call */

type Bai = { lesson_code: string; content_json: unknown };
const GOI = join(
  __dirname,
  '..',
  '..',
  'scripts',
  'pe-da',
  'out',
  'lessons.json',
);
const bai: Bai[] = (JSON.parse(readFileSync(GOI, 'utf8')) as { lessons: Bai[] })
  .lessons;

describe('check-da-nap.mjs băm giống fingerprint()', () => {
  it('gói thật có bài để so (không phải xanh vì rỗng)', () => {
    expect(bai.length).toBeGreaterThan(100);
  });

  it('mọi bài trong gói cho ra CÙNG sha256 ở cả hai phép băm', () => {
    const lech = bai
      .filter(
        (l) =>
          fingerprint(l.content_json).sha256 !== dauVanCuaCong(l.content_json),
      )
      .map((l) => l.lesson_code);
    expect(lech).toEqual([]);
  });

  it('phép băm của cổng KHÔNG phải JSON.stringify trần — thứ tự khoá không được đổi kết quả', () => {
    const a = { b: 1, a: { d: [1, 2], c: 'x' } };
    const b = { a: { c: 'x', d: [1, 2] }, b: 1 };
    expect(dauVanCuaCong(a)).toBe(dauVanCuaCong(b));
    expect(dauVanCuaCong(a)).toBe(fingerprint(a).sha256);
  });
});
