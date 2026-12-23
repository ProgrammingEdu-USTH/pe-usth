/**
 * SỐ CỦA NGƯỜI HỌC (`lib/so-nguoi-hoc.ts`): máy chưa có phiên thì KHÔNG một lời gọi mạng nào; có phiên thì MỘT lời
 * gọi `/api/me/overview` (#112), và chỉ khi máy chủ chưa có đường đó (404) mới quay về bốn đường cũ.
 *
 * VÌ SAO CÓ TỆP NÀY: phần lấy số tách khỏi StudyRoom để các màn của Đài dùng chung. Ca ở review-quiz.test.mjs đọc CHỮ
 * của tệp; các ca ở đây CHẠY nó với `fetch` đếm được. Trang công khai mà gọi `apiFetch` khi chưa có phiên thì mỗi con
 * bot một tài khoản khách.
 *
 * ABLATION: gỡ dòng trả sớm trong `laySo` → ca 1 đỏ. Ca 2 là đối chứng của ca 1: nếu `fetch` giả không bắt được gì
 * thì "0 lời gọi" ở ca 1 không nói lên điều gì. Bỏ `khi404` ở lời gọi gộp → ca 3 đỏ; quay về đường cũ với MỌI lỗi
 * (không riêng 404) → ca 4 đỏ.
 *
 * Chạy: cd frontend && npm run test:unit
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const kho = new Map();
globalThis.localStorage = {
  getItem: (k) => kho.get(k) ?? null,
  setItem: (k, v) => kho.set(k, String(v)),
  removeItem: (k) => kho.delete(k),
};
globalThis.document = { cookie: '' };
globalThis.window = { localStorage: globalThis.localStorage };

const DUONG_CU = {
  '/api/enrolled': { enrolled: [{ id: 'python_advanced', completedLessonNumbers: [1, 2, 99] }] },
  '/api/stats': { xp: 30 },
  '/api/user': { name: ' Lan ' },
  '/api/leaderboard': { entries: [{ rank: 2, name: 'Lan', value: 30, is_me: true }] },
};
const GOP = {
  ok: true,
  name: ' Lan ',
  xp: 30,
  streak: 1,
  enrolled: DUONG_CU['/api/enrolled'].enrolled,
  achievements: [],
  cups: [
    { unit: 'py-nen', state: 'earned', opens_on: null, question_count: 10, pass_mark: 8, first: { score: 9, total: 10, on: '2026-12-10' }, second: { score: 8, total: 10, on: '2026-12-18' }, attempts: 1 },
    { unit: 'py-numpy', state: 'none', opens_on: null, question_count: 10, pass_mark: 8, first: null, second: null, attempts: 0 },
  ],
  leaderboard: { entries: [{ rank: 2, name: 'Lan', value: 30, is_me: true }], me: null },
  mastered_units: { python_advanced: [] },
  study_days: ['2026-12-18'],
};

let goi = [];
/** Trạng thái máy chủ trả cho `/api/me/overview` ở ca đang chạy. */
let gopTraVe = 200;
globalThis.fetch = async (url) => {
  const duong = new URL(url).pathname;
  goi.push(duong);
  if (duong === '/api/me/overview') {
    return gopTraVe === 200
      ? new Response(JSON.stringify(GOP), { status: 200 })
      : new Response(JSON.stringify({ ok: false }), { status: gopTraVe });
  }
  return new Response(JSON.stringify(DUONG_CU[duong]), { status: 200 });
};

// Nạp SAU khi dựng cửa sổ giả: course-progress.ts đọc `window` ngay lúc được nạp.
const { laySo } = await import('../../src/lib/so-nguoi-hoc.ts');
const { EMPTY_USER } = await import('../../src/lib/goc-hoc.ts');

beforeEach(() => {
  goi = [];
  gopTraVe = 200;
});

const tom = (user) => ({
  ten: user.name,
  xp: user.xp,
  xong: user.lessonsDone,
  cup: user.cups && user.cups.map((c) => `${c.phan} ${c.trang}`),
  hang: user.rank,
  loai: user.taiKhoan,
});

test('chưa có phiên: 0 lời gọi mạng, người dùng trống, không bài nào', async () => {
  kho.delete('pe_access');
  const kq = await laySo('python_advanced', 10);
  assert.deepEqual(goi, [], 'có lời gọi mạng khi máy chưa có phiên — mỗi con bot một tài khoản khách');
  assert.deepEqual(kq, { user: EMPTY_USER, done: [] });
});

test('có phiên: ĐÚNG MỘT lời gọi /api/me/overview và dựng đúng số', async () => {
  kho.set('pe_access', 'fx');
  const { user, done } = await laySo('python_advanced', 10);
  assert.deepEqual(goi, ['/api/me/overview'], 'Góc học phải gọi một đường thay cho năm (#112)');
  assert.deepEqual(done, [1, 2], 'bài ngoài khoảng 1..tổng số bài phải bị bỏ');
  assert.deepEqual(tom(user), {
    ten: 'Lan',
    xp: 30,
    xong: 2,
    cup: ['py-nen vang', 'py-numpy chua'],
    hang: { rank: 2, value: 30 },
    loai: 'khach',
  });
});

test('máy chủ chưa có route gộp (404): quay về bốn đường cũ, số vẫn đủ', async () => {
  kho.set('pe_access', 'fx');
  gopTraVe = 404;
  const { user, done } = await laySo('python_advanced', 10);
  assert.deepEqual([...goi].sort(), ['/api/me/overview', ...Object.keys(DUONG_CU)].sort());
  assert.deepEqual(done, [1, 2]);
  assert.deepEqual(tom(user), {
    ten: 'Lan',
    xp: 30,
    xong: 2,
    cup: null, // máy chủ bản cũ chưa có cúp: nói chưa đọc được, không vẽ kệ trống
    hang: { rank: 2, value: 30 },
    loai: 'khach',
  });
});

test('route gộp lỗi KHÁC 404 (500): không gọi thêm bốn đường, mọi số là "chưa biết"', async () => {
  kho.set('pe_access', 'fx');
  gopTraVe = 500;
  const { user, done } = await laySo('python_advanced', 10);
  // Máy chủ đang lỗi thì bốn lượt gọi nữa chỉ dồn thêm tải lên đúng chỗ đang hỏng.
  assert.deepEqual(goi, ['/api/me/overview']);
  assert.deepEqual(done, []);
  assert.deepEqual(tom(user), { ten: null, xp: null, xong: null, cup: null, hang: null, loai: 'khach' });
});
