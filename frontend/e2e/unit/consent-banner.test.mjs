import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { COOKIE_DA_HOI, daHoi, nhoDaHoi, quenDaHoi } from '../../src/lib/da-hoi-dong-y.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const FE = join(HERE, '..', '..');
const ROOT = join(FE, '..');

const doc = (p) => readFileSync(p, 'utf8').replace(/\r/g, '');

const boChuThich = (s) =>
  s
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((d) => !d.trimStart().startsWith('//'))
    .join('\n');

const BANNER = doc(join(FE, 'src', 'components', 'python-studio', 'ConsentBanner.tsx'));
const CSS = doc(join(FE, 'src', 'components', 'python-studio', 'consent-banner.module.css'));
const LIB = doc(join(FE, 'src', 'lib', 'log-consent.ts'));
const HOOK = doc(join(FE, 'src', 'components', 'python-studio', 'useLessonData.ts'));
const SHELL = doc(join(FE, 'src', 'components', 'python-studio', 'StudioLesson.tsx'));
const KINDS = doc(join(ROOT, 'src', 'learning-events', 'learning-event-kinds.ts'));

test('hai nút dùng CÙNG MỘT class — không có nút chính nổi hơn', () => {
  const soLanChon = (BANNER.match(/className=\{c\.chon\}/g) ?? []).length;
  assert.equal(soLanChon, 2, 'phải đúng hai nút, cùng class `chon`');
  assert.ok(
    !/className=\{c\.chonChinh\}|className=\{`\$\{c\.chon\}/.test(BANNER),
    'không được thêm biến thể class cho một trong hai nút',
  );
});

test('CSS của nút không có nền đậm/chữ trắng cho riêng một nút', () => {
  const selectorNut = CSS.match(/^\s*\.chon[^{]*\{/gm) ?? [];
  assert.equal(selectorNut.length, 3, `selector nút lạ: ${selectorNut.join(' ')}`);
  assert.ok(/\.chon\s*\{[^}]*flex:\s*1/.test(CSS), 'hai nút phải chia đều chiều ngang');
});

test('KHÔNG có nút đóng (×) và KHÔNG tự tắt sau một khoảng thời gian', () => {
  const ma = boChuThich(BANNER);
  assert.ok(
    !/onDismiss|setTimeout|×|&times;/.test(ma),
    'hộp này không được đóng/tự tắt',
  );
  const DONG_LAI = /\{focus \|\| chuaLuu \? \(\s*<button type="button" className=\{c\.dongNut\}[\s\S]*?<\/button>\s*\) : null\}/;
  assert.match(ma, DONG_LAI);
  assert.equal((ma.replace(DONG_LAI, '').match(/<button/g) ?? []).length, 2);
});

test('không chặn bài học — `aria-modal` phải là false', () => {
  assert.ok(/role="dialog"/.test(BANNER));
  assert.ok(/aria-modal=\{false\}/.test(BANNER), 'aria-modal phải tường minh là false');
});

test('số ngày trong hộp KHỚP `HAN_LUU_NGAY` của backend', () => {
  const mBackend = /export const HAN_LUU_NGAY = (\d+);/.exec(KINDS);
  assert.ok(mBackend, 'không đọc được HAN_LUU_NGAY ở backend');
  const ngay = Number(mBackend[1]);

  const mHop = /hanLuu:\s*'[^']*?(\d+)\s*ngày/.exec(LIB);
  assert.ok(mHop, 'không đọc được số ngày trong MO_TA_PHAM_VI.hanLuu');
  assert.equal(
    Number(mHop[1]),
    ngay,
    `hộp nói ${mHop[1]} ngày nhưng backend giữ ${ngay} ngày`,
  );
});

test('hộp nói rõ hai thứ KHÔNG bị gửi: mã nguồn (kể cả hash) và thông tin cá nhân', () => {
  assert.ok(/KHÔNG gửi mã Python/.test(LIB), 'phải nói rõ không gửi mã nguồn');
  assert.ok(/hash/i.test(LIB), 'phải nói rõ kể cả dạng hash — đó là chỗ người ta nghi');
  assert.ok(/KHÔNG có tên, email/.test(LIB));
  assert.ok(/'codeHash'/.test(KINDS), 'codeHash phải nằm trong KHOA_CAM_PAYLOAD');
  assert.ok(/'code'/.test(KINDS), 'code phải nằm trong KHOA_CAM_PAYLOAD');
});

test('bản mô tả nằm cạnh PHIÊN BẢN, không rải trong component', () => {
  assert.ok(/MO_TA_PHAM_VI/.test(BANNER), 'component phải đọc từ MO_TA_PHAM_VI');
  assert.ok(
    !/Chúng tôi ghi lại bạn mở bài|xoá toàn bộ sau/.test(BANNER),
    'nguyên văn mô tả không được viết trong component',
  );
});

test('hộp hiện theo `shouldAsk`, không theo `!granted`', () => {
  assert.match(SHELL, /notice=\{\s*consentBox \? \(\s*<ConsentBanner\s/);
  assert.match(HOOK, /if \(dongY\.shouldAsk && !daHoi\(dongY\.version\)\) setConsentBox\('asked'\);/);
  assert.equal((boChuThich(HOOK).match(/setConsentBox\('asked'\)/g) ?? []).length, 1);
  assert.doesNotMatch(boChuThich(HOOK) + boChuThich(SHELL), /!(?:consent|dongY)\??\.granted/, 'không được dựng hộp theo !granted');
});

test('`consent === null` (chưa đọc xong) KHÔNG hiện hộp', () => {
  assert.ok(/const \[consent, setConsent\] = useState<TrangThaiDongY \| null>\(null\)/.test(HOOK));
  assert.match(HOOK, /useState<LessonData\['consentBox'\]>\(null\)/);
  assert.ok(/consent\?\./.test(SHELL), 'phải giữ optional chaining');
});

test('`napTrangThaiDongY` nằm TRONG Promise.all, không là lượt thứ tư nối đuôi', () => {
  const m = /const \[profile, enrolledBody, contentDau, dongY\] = await Promise\.all\(\[([\s\S]*?)\]\)/.exec(
    HOOK,
  );
  assert.ok(m, 'không thấy Promise.all bốn nhánh');
  assert.ok(/napTrangThaiDongY\(\)/.test(m[1]), 'lượt đọc đồng ý phải ở trong Promise.all');
  const soNhanh = (m[1].match(/\w+\(/g) ?? []).length;
  assert.equal(soNhanh, 4, `phải đúng 4 nhánh, đang có ${soNhanh}`);
});

test('cổng ghi mở TRƯỚC `datBoiCanhBai` — nếu không là mất `X-Lesson.Open`', () => {
  const viTriNap = HOOK.indexOf('napTrangThaiDongY()');
  const viTriBoiCanh = HOOK.indexOf('datBoiCanhBai({');
  assert.ok(viTriNap > 0 && viTriBoiCanh > 0);
  assert.ok(
    viTriNap < viTriBoiCanh,
    'napTrangThaiDongY phải chạy trước datBoiCanhBai',
  );
});

test('quyết định lấy trạng thái từ MÁY CHỦ TRẢ VỀ, không từ `granted` vừa gửi', () => {
  assert.ok(
    /const tt = await guiQuyetDinhDongY\(granted\);\s*if \(!tt\) return false;\s*setConsent\(tt\);/.test(boChuThich(HOOK)),
    'decideConsent phải setConsent bằng kết quả máy chủ trả về',
  );
  assert.ok(
    !/setConsent\(\{[^}]*granted\s*[,}]/.test(HOOK),
    'không được tự dựng trạng thái từ giá trị vừa gửi',
  );
});

test('client KHÔNG gửi `version` — máy chủ đặt nó', () => {
  const m = /body: JSON\.stringify\(\{([^}]*)\}\)/.exec(LIB);
  assert.ok(m, 'không thấy body của POST consent');
  assert.ok(/granted/.test(m[1]));
  assert.ok(!/version/.test(m[1]), 'body không được mang version');
});

test('không đọc được trạng thái -> cổng ĐÓNG, và KHÔNG hỏi', () => {
  const m = /const KHI_KHONG_DOC_DUOC: TrangThaiDongY = \{([\s\S]*?)\};/.exec(LIB);
  assert.ok(m, 'không thấy KHI_KHONG_DOC_DUOC');
  assert.ok(/granted: false/.test(m[1]));
  assert.ok(/shouldAsk: false/.test(m[1]));
  assert.ok(
    (LIB.match(/datDongYGhiNhatKy\(false\)/g) ?? []).length >= 2,
    'cả hai nhánh catch phải đóng cổng tường minh',
  );
});

test('`granted` so bằng `=== true`, không qua phép ép kiểu lỏng', () => {
  assert.ok(/granted: o\.granted === true/.test(LIB));
  assert.ok(!/Boolean\(o\.granted\)|!!o\.granted/.test(LIB));
});

test('danh sách "ghi lại" nằm trong `details` ĐÓNG SẴN (không có `open`)', () => {
  const ma = boChuThich(BANNER);
  const m = /<details\b([^>]*)>([\s\S]*?)<\/details>/.exec(ma);
  assert.ok(m, 'danh sách "ghi lại" phải nằm trong <details>');
  assert.ok(!/\bopen\b/.test(m[1]), '<details> không được mở sẵn');
  assert.ok(/MO_TA_PHAM_VI\.thu\.map/.test(m[2]), 'danh sách bên trong phải là `thu`');
});

test('cột "KHÔNG ghi" KHÔNG bị gập — gập nó là chôn nửa người đọc cần thấy nhất', () => {
  const ma = boChuThich(BANNER);
  assert.equal((ma.match(/<details\b/g) ?? []).length, 1, 'chỉ gập đúng một danh sách');
  const trongDetails = /<details\b[^>]*>[\s\S]*?<\/details>/.exec(ma)[0];
  assert.ok(!/khongThu/.test(trongDetails), '`khongThu` không được nằm trong <details>');
  assert.ok(/MO_TA_PHAM_VI\.khongThu\.map/.test(ma), 'cột KHÔNG ghi vẫn phải được dựng');
});

test('cookie "đã hỏi": lần đầu hỏi, sau đó thôi; bản mô tả đổi phiên bản thì hỏi lại', () => {
  const doc = { cookie: 'pe_has_session=1' };
  assert.equal(daHoi('2026-11-19', doc), false);
  assert.equal(doc.cookie, 'pe_has_session=1', 'mới đọc thì chưa ghi gì');
  nhoDaHoi('2026-11-19', doc, true);
  assert.equal(doc.cookie, `${COOKIE_DA_HOI}=2026-11-19; path=/; max-age=15552000; SameSite=Lax; Secure`);
  const sau = { cookie: `a=1; ${COOKIE_DA_HOI}=2026-11-19; b=2` };
  assert.equal(daHoi('2026-11-19', sau), true);
  assert.equal(daHoi('2027-01-01', sau), false, 'phiên bản mới phải được hỏi lại');
  nhoDaHoi('2027-01-01', sau, false);
  assert.doesNotMatch(sau.cookie, /Secure/, 'http (máy phát triển) mà đặt Secure là cookie không lưu được');
  const cu = { cookie: `${COOKIE_DA_HOI}=` };
  assert.equal(daHoi('', cu), false);
  nhoDaHoi('', cu);
  assert.equal(cu.cookie, `${COOKIE_DA_HOI}=`);
  quenDaHoi(sau);
  assert.match(sau.cookie, new RegExp(`^${COOKIE_DA_HOI}=; path=/; max-age=0`));
  assert.match(BANNER, /useEffect\(\(\) => nhoDaHoi\(version\), \[version\]\)/);
  assert.doesNotMatch(boChuThich(HOOK) + boChuThich(SHELL), /nhoDaHoi/);
});

test('bấm "Không" thì trang này dừng ghi TRƯỚC khi gọi mạng, và không có đường nào tạo tài khoản khách để nhận câu trả lời', () => {
  const gui = LIB.slice(LIB.indexOf('export async function guiQuyetDinhDongY'));
  assert.match(gui, /if \(!granted\) datDongYGhiNhatKy\(false\);\s*try \{\s*const res = await apiFetch\(/);
  assert.doesNotMatch(doc(join(FE, 'src', 'lib', 'api.ts')), /auth\/guest|taoKhach/);
});

test('cookie KHÔNG thay được sự đồng ý: không chứa câu trả lời, và không chỗ nào đọc nó để mở cổng ghi', () => {
  const COOKIE = boChuThich(doc(join(FE, 'src', 'lib', 'da-hoi-dong-y.ts')));
  assert.doesNotMatch(COOKIE, /granted|datDongY|userId|email|localStorage/);
  assert.doesNotMatch(boChuThich(LIB), /da-hoi-dong-y|document\.cookie/, 'log-consent chỉ nghe máy chủ');
});

test('chưa lưu được thì nói ra: `null` tách khỏi "đã ghi", hộp ở lại', () => {
  const gui = LIB.slice(LIB.indexOf('export async function guiQuyetDinhDongY'));
  assert.match(gui, /if \(!res\.ok\) throw/, 'máy chủ trả lỗi cũng phải đi qua nhánh đóng cổng');
  assert.match(gui, /catch \{\s*datDongYGhiNhatKy\(false\);\s*return null;/);
  assert.match(BANNER, /setChuaLuu\(!\(await onDecide\(granted\)\)\)/);
  assert.doesNotMatch(CSS, /\.chuaLuu:empty \{[^}]*display: none/, 'vùng status phải ở sẵn trong cây trợ năng');
});

test('có chỗ đổi ý ở mọi màn: dòng trạng thái theo MÁY CHỦ, mở lại đúng hộp này', () => {
  assert.match(SHELL, /consent\?\.version && consentBox !== 'asked' \? \(\s*<ConsentLine granted=\{consent\.granted\}/);
  const DONG = doc(join(FE, 'src', 'components', 'python-studio', 'ConsentLine.tsx'));
  assert.match(DONG, /aria-expanded=\{open\}/);
  assert.match(CSS, /\.dongNut \{[^}]*min-height: 44px/);
});
