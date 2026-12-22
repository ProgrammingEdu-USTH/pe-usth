// Vì sao có file này: nộp bài đạt mà lượt lưu hỏng (rớt Wi-Fi, máy chủ khởi động lại) thì người học từng KẸT. Màn tổng
// kết bảo "Nộp bài ở màn trước", màn trước chỉ còn nút "Tiếp tục" đưa ngược về tổng kết, và không nút nào gửi lại:
// bài không bao giờ được tính là xong. Đo 23/12/2026 trên bản dựng thật, đúng cho cả 143 bài có chấm.
//
// Chạy đúng `primaryCta` với bài THẬT, không đọc chữ trong nguồn.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import ts from 'typescript';

import { buildScreens, initialLessonDraft } from '../../src/lib/studio-lesson.ts';

const goc = (p) => new URL(`../../${p}`, import.meta.url);
/** `cta.ts` dùng bí danh `@/` và kéo theo một tệp .tsx chỉ để lấy nhãn: dịch rồi nạp qua data URL, thay nhãn bằng bản giả. */
async function napCta() {
  const { outputText } = ts.transpileModule(readFileSync(goc('src/components/python-studio/cta.ts'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  const ma = outputText
    .replace("'@/lib/studio-lesson'", `'${goc('src/lib/studio-lesson.ts').href}'`)
    .replace("'./screens/chrome'", "'data:text/javascript,export const eyebrowOf=(s)=>({label:s.kind})'");
  return import(`data:text/javascript;base64,${Buffer.from(ma).toString('base64')}`);
}
const { primaryCta } = await napCta();

const lesson = JSON.parse(readFileSync(goc('../scripts/pe-da/out/lessons.json'), 'utf8')).lessons
  .map((l) => l.content_json)
  .find((l) => l.step_4?.tests?.length);
const screens = buildScreens(lesson);
const xongHet = { ...initialLessonDraft(lesson), done: Object.fromEntries(screens.map((s) => [s.key, true])) };
const nut = (kind, them = {}) =>
  primaryCta({
    lesson, screens, scr: screens.find((s) => s.kind === kind), draft: xongHet, checked: false, verdict: null,
    completed: false, hasNextLesson: true, lessonNo: 5, running: false, busy: false, result: null, ...them,
  });

test('làm xong hết mà chưa lưu được: nút cuối bài gửi lại, không bắt "nộp ở màn trước"', () => {
  // Màn bài tập đã đạt chỉ còn đi tiếp, nên màn tổng kết là chỗ DUY NHẤT gửi lại được.
  assert.equal(nut('sandbox').action, 'next');
  assert.deepEqual(nut('recap'), { label: 'Lưu lại kết quả', tone: 'accent', disabled: false, busy: false, action: 'complete' });
});

test('đang lưu thì nói "Đang lưu…" và khoá nút; lưu xong thì sang bài sau; chưa đạt thì chưa cho lưu', () => {
  const dangLuu = nut('recap', { busy: true });
  assert.equal(dangLuu.label, 'Đang lưu…');
  assert.equal(dangLuu.disabled, true);
  assert.equal(nut('recap', { completed: true }).action, 'nextLesson');
  // Không mở đường tắt: bài tập chưa đạt thì nút vẫn đưa về bài tập.
  const draft = { ...xongHet, done: { ...xongHet.done, 's4-sandbox': false } };
  assert.equal(nut('recap', { draft }).action, 'toSandbox');
});
