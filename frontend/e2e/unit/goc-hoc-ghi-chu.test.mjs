/**
 * GIẤY NHỚ (`lib/goc-hoc-ghi-chu.ts`): luật sinh tách khỏi engine để phiếu quan sát của Đài dùng chung.
 *
 * Điều phải giữ: mọi con số trên giấy là số thật. Chưa đọc được thì giấy nói thế, và nói đúng LÝ DO — máy chưa có phiên
 * khác máy có phiên mà máy chủ chưa trả.
 *
 * ABLATION (số ca đỏ) ghi trong commit.
 *
 * Chạy: cd frontend && npm run test:unit
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { taoGhiChu } from '../../src/lib/goc-hoc-ghi-chu.ts';

const CUR = { m: { name: 'Pandas: bảng dữ liệu', short: 'Pandas' }, l: { no: 3, title: 'Lọc theo điều kiện', minutes: 8, xp: 15 } };
const CHUNG = { cur: CUR, total: 10, pct: 20, tenKhoa: 'Python cho Data Analyst' };
const DAY_DU = { signedIn: true, lessonsDone: 2, rank: { rank: 4, value: 1234 } };

test('đủ số: bài tiếp theo, tiến độ khoá, xếp hạng — đúng thứ tự, đúng đích', () => {
  const [bai, tienDo, hang, thua] = taoGhiChu({ ...CHUNG, user: DAY_DU });
  assert.equal(thua, undefined);
  assert.deepEqual(bai, {
    ic: 'Bài 3', sh: 'Pandas', l3: '8 phút', k: 'Bài tiếp theo', t: 'Lọc theo điều kiện',
    b: 'Pandas: bảng dữ liệu. 8 phút · +15 XP.', act: 'Xem bài', go: ['learn', {}], c: '--note-y',
  });
  assert.deepEqual(
    [tienDo.ic, tienDo.l3, tienDo.k, tienDo.t, tienDo.go[0], tienDo.c],
    ['2/10', '20%', 'Khoá đang học', 'Đã xong 2/10 bài', 'roadmap', '--note-g'],
  );
  assert.match(tienDo.b, /^Python cho Data Analyst\. /);
  assert.deepEqual([hang.ic, hang.l3, hang.t, hang.go, hang.c], ['#4', '1.234 XP', 'Bạn đang hạng 4', ['phone', { tab: 'rank' }], '--note-p']);
});

test('chưa đọc được: không con số nào, và lý do khác nhau theo việc máy đã có phiên hay chưa', () => {
  for (const [signedIn, lyDo] of [[true, /Máy chủ chưa trả số của bạn/], [false, /Máy này chưa có phiên học/]]) {
    const ra = taoGhiChu({ ...CHUNG, user: { signedIn, lessonsDone: null, rank: null } });
    assert.deepEqual(ra.map((n) => n.k), ['Bài tiếp theo', 'Tiến độ'], 'không có hạng thì không có tờ xếp hạng');
    const tienDo = ra[1];
    assert.deepEqual([tienDo.ic, tienDo.l3, tienDo.t, tienDo.c], ['—', 'chưa rõ', 'Chưa đọc được tiến độ', '--note-b']);
    assert.match(tienDo.b, lyDo);
    assert.doesNotMatch(`${tienDo.ic}${tienDo.l3}${tienDo.t}${tienDo.b}`, /\d/, 'số bịa trên tờ "chưa đọc được"');
  }
});

test('không có bài để gợi ý thì không có tờ bài tiếp theo', () => {
  assert.deepEqual(taoGhiChu({ ...CHUNG, cur: null, user: DAY_DU }).map((n) => n.k), ['Khoá đang học', 'Bảng xếp hạng']);
});

test('tới ngày làm lần hai của một cúp: tờ đó đứng đầu, vì phòng chỉ dán hai tờ; còn chờ thì không có tờ nào', () => {
  const cup = { phan: 'py-numpy', ten: 'NumPy', trang: 'mo', moTu: null, soCau: 10, diemDat: 8, lan1: { diem: 9, tong: 10, ngay: '2026-12-10' }, lan2: null, luot: 0 };
  const [dau] = taoGhiChu({ ...CHUNG, user: { ...DAY_DU, cups: [cup] } });
  assert.deepEqual([dau.t, dau.go], ['Lần hai của cúp NumPy', ['achievements', {}]]);
  assert.match(dau.b, /10\/12.*10 câu không trùng với lần một/);
  const cho = taoGhiChu({ ...CHUNG, user: { ...DAY_DU, cups: [{ ...cup, trang: 'cho', moTu: '2026-12-30' }] } });
  assert.deepEqual(cho.map((n) => n.k), ['Bài tiếp theo', 'Khoá đang học', 'Bảng xếp hạng']);
});

test('engine dựng giấy bằng hàm dùng chung, không giữ bản thứ hai', () => {
  const engine = readFileSync(new URL('../../src/components/goc-hoc/engine.js', import.meta.url), 'utf8');
  // Chỉ ghim việc engine GỌI hàm dùng chung; đổi tên đối số hay xuống dòng thì hành vi vẫn thế, không đáng đỏ.
  assert.match(engine, /const GHI_CHU = taoGhiChu\(/);
  assert.doesNotMatch(engine, /'Xem xếp hạng'|'Chưa đọc được tiến độ'/, 'chữ của tờ giấy còn nằm trong engine: hai bản sẽ lệch nhau');
});
