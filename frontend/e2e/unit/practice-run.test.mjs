import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { khopDapAn } from '../../src/lib/studio-lesson.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const doc = (p) => readFileSync(join(ROOT, p), 'utf8');

const SRC_MAN = doc('frontend/src/components/python-studio/screens/PracticeScreen.tsx');
const SRC_RUN = doc('frontend/src/components/python-studio/useCodeRunner.ts');
const BUILD = JSON.parse(doc('scripts/pe-da/out/lessons.json'));

const THAN_CHAY_THU = (() => {
  const i = SRC_RUN.indexOf('function chayThu(');
  assert.ok(i > 0, 'không tìm thấy chayThu trong useCodeRunner');
  return SRC_RUN.slice(i, SRC_RUN.indexOf('function passedAll', i));
})();

test('bản dựng: đủ câu luyện tập CHẠY ĐƯỢC để tính năng có nghĩa', () => {
  let co = 0;
  const bai = new Set();
  for (const l of BUILD.lessons) {
    for (const p of l.content_json.step_2?.practice ?? []) {
      if (p.answerCode && p.answerExpected) {
        co += 1;
        bai.add(l.lesson_code);
      }
    }
  }
  assert.ok(co >= 60, `chỉ còn ${co} câu luyện tập chạy được`);
  assert.ok(bai.size >= 55, `chỉ còn ${bai.size} bài`);
});

test('chayThu chạy KHÔNG kèm ca chấm — đây là ca bắt lỗi', () => {
  assert.ok(/tests:\s*\[\]/.test(THAN_CHAY_THU), 'chayThu không truyền `tests: []`');
  assert.ok(
    !/four\.tests/.test(THAN_CHAY_THU),
    'chayThu vẫn lấy ca chấm của bài — đó chính là lỗi nó ra đời để tránh',
  );
});

test('chayThu KHÔNG truyền `contract` và KHÔNG ghi nhật ký', () => {
  assert.ok(!/contract/.test(THAN_CHAY_THU), 'chayThu truyền contract');
  assert.ok(!/ghiLuotChay|ghiBamDung/.test(THAN_CHAY_THU), 'chayThu ghi nhật ký lần thử');
  assert.ok(/packages:/.test(THAN_CHAY_THU) && /dataFiles:/.test(THAN_CHAY_THU));
});

test('màn luyện tập gọi `chayThu`, KHÔNG gọi `onRun`', () => {
  assert.ok(/chayThu\(typed,/.test(SRC_MAN), 'không gọi chayThu với mã người học');
  assert.ok(!/onRun/.test(SRC_MAN), 'màn luyện tập gọi onRun — đó là đường của bài tập');
});

test('CỔNG: câu chạy được thì phải CHẠY mới mở đáp án', () => {
  assert.ok(
    /disabled=\{!typed\.trim\(\) \|\| \(chayDuoc && !daChay\)\}/.test(SRC_MAN),
    'nút "Xem đáp án" không đòi đã chạy',
  );
  assert.ok(/Chạy thử rồi mới xem được/.test(SRC_MAN));
  assert.ok(/Viết thử rồi mới xem được/.test(SRC_MAN), 'mất nhãn cổng cũ của 606 câu kia');
});

test('sửa code thì kết quả cũ bị XOÁ', () => {
  const onChange = SRC_MAN.slice(SRC_MAN.indexOf('onChange={(e) => {'), SRC_MAN.indexOf('/>', SRC_MAN.indexOf('onChange={(e) => {')));
  assert.ok(/if \(ketQua\)/.test(onChange), 'onChange không kiểm có kết quả cũ');
  assert.ok(
    /setKetQuaTheoCau/.test(onChange),
    'sửa code mà không dọn kết quả cũ — một đầu ra của bản trước nằm dưới bản đang gõ',
  );
});

test('verdict dùng `khopDapAn` và NÓI RA giới hạn của phép so', () => {
  assert.ok(/khopDapAn\(/.test(SRC_MAN), 'không dùng khopDapAn');
  assert.ok(
    /chưa khớp từng ký tự/.test(SRC_MAN),
    'verdict viết "sai" thay vì "chưa khớp từng ký tự"',
  );
  assert.equal(khopDapAn('25', '25\n'), true);
  assert.equal(khopDapAn("'25'", '25'), false, 'khopDapAn bỏ qua dấu nháy — hai giá trị khác nhau');
  assert.equal(khopDapAn('', '25'), false, 'chuỗi rỗng không được tính là khớp');
});

test('606 câu KHÔNG có answerCode giữ nguyên ô văn bản', () => {
  assert.ok(
    /const chayDuoc = Boolean\(item\.answerCode && item\.answerExpected\)/.test(SRC_MAN),
    'điều kiện chạy được không đọc cả hai trường',
  );
  let thieuMotNua = 0;
  for (const l of BUILD.lessons)
    for (const p of l.content_json.step_2?.practice ?? [])
      if (Boolean(p.answerCode) !== Boolean(p.answerExpected)) thieuMotNua += 1;
  assert.equal(thieuMotNua, 0, 'có câu chỉ có một trong hai trường');
});

test('state của màn luyện tập KHOÁ THEO CÂU — nếu không nó rò sang câu sau', () => {
  assert.ok(
    /ketQuaTheoCau\[at\]/.test(SRC_MAN) && /daChayTheoCau\[at\]/.test(SRC_MAN),
    'state không khoá theo chỉ số câu — nó sẽ rò sang câu sau',
  );
  assert.ok(
    !/useState<RunResult \| null>\(null\)/.test(SRC_MAN),
    'còn một biến state trần cho kết quả — đúng hình dạng đã gây ra lỗi rò',
  );
  const SRC_SL = doc('frontend/src/components/python-studio/StudioLesson.tsx');
  const i = SRC_SL.indexOf('<LessonScreenView');
  assert.ok(i > 0, 'không tìm thấy chỗ mount LessonScreenView');
});
