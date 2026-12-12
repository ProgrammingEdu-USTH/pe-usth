/**
 * SỐ CỦA NGƯỜI HỌC (`lib/so-nguoi-hoc.ts`): máy chưa có phiên thì KHÔNG một lời gọi mạng nào.
 *
 * VÌ SAO CÓ TỆP NÀY: phần lấy số tách khỏi StudyRoom để các màn của Đài dùng chung. Ca ở review-quiz.test.mjs đọc CHỮ
 * của tệp; ca đầu ở đây CHẠY nó với `fetch` đếm được. Trang công khai mà gọi `apiFetch` khi chưa có phiên thì mỗi con
 * bot một tài khoản khách.
 *
 * ABLATION: gỡ dòng trả sớm trong `laySo` → ca 1 đỏ (5 lời gọi). Ca 2 là đối chứng: nếu `fetch` giả không bắt được
 * gì thì "0 lời gọi" ở ca 1 không nói lên điều gì.
 *
 * Chạy: cd frontend && npm run test:unit
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

const kho = new Map();
globalThis.localStorage = {
  getItem: (k) => kho.get(k) ?? null,
  setItem: (k, v) => kho.set(k, String(v)),
  removeItem: (k) => kho.delete(k),
};
globalThis.document = { cookie: '' };
globalThis.window = { localStorage: globalThis.localStorage };

const TRA_VE = {
  '/api/enrolled': { enrolled: [{ id: 'python_advanced', completedLessonNumbers: [1, 2, 99] }] },
  '/api/stats': { xp: 30 },
  '/api/user': { name: ' Lan ' },
  '/api/achievements': { achievements: [] },
  '/api/leaderboard': { entries: [{ rank: 2, name: 'Lan', value: 30, is_me: true }] },
};
const goi = [];
globalThis.fetch = async (url) => {
  const duong = new URL(url).pathname;
  goi.push(duong);
  return new Response(JSON.stringify(TRA_VE[duong]), { status: 200 });
};

// Nạp SAU khi dựng cửa sổ giả: course-progress.ts đọc `window` ngay lúc được nạp.
const { laySo } = await import('../../src/lib/so-nguoi-hoc.ts');
const { EMPTY_USER } = await import('../../src/lib/goc-hoc.ts');

test('chưa có phiên: 0 lời gọi mạng, người dùng trống, không bài nào', async () => {
  const kq = await laySo('python_advanced', 10);
  assert.deepEqual(goi, [], 'có lời gọi mạng khi máy chưa có phiên — mỗi con bot một tài khoản khách');
  assert.deepEqual(kq, { user: EMPTY_USER, done: [] });
});

test('đối chứng: có phiên thì hỏi đủ năm đường và dựng đúng số', async () => {
  kho.set('pe_access', 'fx');
  const { user, done } = await laySo('python_advanced', 10);
  assert.deepEqual([...goi].sort(), Object.keys(TRA_VE).sort());
  assert.deepEqual(done, [1, 2], 'bài ngoài khoảng 1..tổng số bài phải bị bỏ');
  assert.deepEqual(
    { ten: user.name, xp: user.xp, xong: user.lessonsDone, huyHieu: user.badges, hang: user.rank, loai: user.taiKhoan },
    { ten: 'Lan', xp: 30, xong: 2, huyHieu: { done: 0, total: 0 }, hang: { rank: 2, value: 30 }, loai: 'khach' },
  );
});
