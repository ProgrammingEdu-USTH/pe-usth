// Ôn tập (/practice), Hồ sơ (/profile) và Khảo sát (/onboarding) trên ĐIỆN THOẠI và MÁY TÍNH BẢNG.
//
// VÌ SAO CÓ CỔNG NÀY. Đo 30/11/2026 bằng Playwright + Chrome, giả lập thiết bị (isMobile,
// hasTouch, DPR 2–3) ở 844×390 · 667×375 · 390×844 · 360×740 · 768×1024 · 820×1180 ·
// 1024×768 · 1180×820:
//
//   | chỗ                                         | khổ             | trước                 | sau              |
//   |---------------------------------------------|-----------------|-----------------------|------------------|
//   | /practice phương án 2–4 dưới thanh dính đáy | 844×390         | bị đè (elementFromPt) | không bị đè      |
//   | /practice thanh "Câu trước/tiếp theo"       | 1024×768        | đáy y = 787 / màn 768 | 754 / 768        |
//   | /practice ô soạn mã ngắt giữa tên biến      | 667×375         | `li` / `st[int]`      | một dòng, cuộn   |
//   | /profile vùng nội dung                      | 844×390         | 79–110px cho ~900px   | trang cuộn, đủ   |
//   | /profile trang rộng hơn màn                 | 390×844         | 404 > 390             | 390 = 390        |
//   | /profile "Quay lại" · "Đổi tên"             | mọi khổ         | 17px · 22px           | 44px · 44px      |
//   | /onboarding "Tiếp theo"                     | điện thoại      | 32px                  | 44px             |
//
// GIỚI HẠN PHẢI NÓI RA: cổng này đọc mã TĨNH. Nó giữ các luật đã khai (và thứ tự của chúng —
// hai tệp CSS module cùng độ đặc hiệu thì luật ĐỨNG SAU thắng), không chứng minh layout
// đúng; các số ở bảng trên là của Chrome giả lập, không của cổng này.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src');
const doc = (...p) => readFileSync(join(SRC, ...p), 'utf8').replace(/\r\n/g, '\n');
const boChuThichCss = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
const boChuThichJs = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^[ \t]*\/\/.*$/gm, '');

/**
 * Mọi luật của một tệp CSS theo thứ tự xuất hiện: { media, sel: [selector…], than, viTri }.
 * `media` là điều kiện @media bao ngoài (khoảng trắng chuẩn hoá), '' nếu không có.
 * Đếm ngoặc chứ không dùng regex lồng nhau.
 */
function luat(css) {
  const ra = [];
  const chay = (doan, media) => {
    let i = 0;
    while (i < doan.length) {
      const mo = doan.indexOf('{', i);
      if (mo < 0) break;
      const dau = doan.slice(i, mo).trim();
      let sau = 1;
      let j = mo + 1;
      for (; j < doan.length && sau > 0; j++) {
        if (doan[j] === '{') sau++;
        else if (doan[j] === '}') sau--;
      }
      const than = doan.slice(mo + 1, j - 1);
      if (dau.startsWith('@media')) chay(than, dau.replace(/^@media\s*/, '').replace(/\s+/g, ' '));
      else if (!dau.startsWith('@')) {
        ra.push({ media, sel: dau.split(',').map((s) => s.trim().replace(/\s+/g, ' ')), than, viTri: ra.length });
      }
      i = j;
    }
  };
  chay(css, '');
  return ra;
}
const giaTri = (than, prop) => {
  const m = than.match(new RegExp(`(?:^|;|\\s)${prop}\\s*:\\s*([^;]+)`));
  return m ? m[1].trim() : null;
};
/** Luật (cuối cùng — luật đứng sau thắng) có selector `sel` và điều kiện media thoả `hopMedia`. */
const tim = (ds, sel, hopMedia, prop) =>
  ds.filter((l) => l.sel.includes(sel) && hopMedia(l.media) && (!prop || giaTri(l.than, prop) !== null)).at(-1);

const laNgangThap = (m) => /orientation:\s*landscape/.test(m) && /max-height:\s*(\d+)px/.test(m) && Number(m.match(/max-height:\s*(\d+)px/)[1]) <= 560;
const laManHep = (m) => /max-width:\s*900px/.test(m);
const laCamUng = (m) => /pointer:\s*coarse/.test(m);
const khongMedia = (m) => m === '';

const PR_CSS = luat(boChuThichCss(doc('components', 'practice', 'daily-practice.module.css')));
const PR_TSX = boChuThichJs(doc('components', 'practice', 'DailyPracticeView.tsx'));

test('Ôn tập xoay ngang: thanh "Câu trước / Câu tiếp theo" KHÔNG dính đáy (đè phương án), và luật đó đứng SAU luật dính đáy', () => {
  const dinh = tim(PR_CSS, '.bottomNav.bottomNav', laManHep, 'position');
  assert.ok(dinh, 'thiếu luật thanh điều hướng ở màn hẹp');
  assert.equal(giaTri(dinh.than, 'position'), 'sticky', 'màn hẹp dọc: thanh dính đáy để luôn bấm được');
  const ngang = tim(PR_CSS, '.bottomNav.bottomNav', laNgangThap, 'position');
  assert.ok(ngang, 'thiếu luật thanh điều hướng cho điện thoại xoay ngang (thấp ≤ 560px)');
  assert.equal(giaTri(ngang.than, 'position'), 'static');
  assert.ok(ngang.viTri > dinh.viTri, 'luật xoay ngang phải đứng SAU luật dính đáy — cùng độ đặc hiệu, luật sau thắng');
});

test('Ôn tập máy tính bảng ngang: bìa sách chừa chỗ cho CẢ thanh chọn câu lẫn thanh điều hướng', () => {
  const coSo = tim(PR_CSS, '.cover.cover', khongMedia, 'height');
  assert.ok(coSo, 'thiếu luật chiều cao bìa ngoài @media');
  const m = giaTri(coSo.than, 'height').match(/calc\(100cqh\s*-\s*(\d+)px\)/);
  assert.ok(m, `chiều cao bìa phải theo vùng sân khấu (100cqh − …), đang là: ${giaTri(coSo.than, 'height')}`);
  // 56 thanh chọn câu + 58 thanh điều hướng + 3 khe × 12 — bớt đi là thanh điều hướng thò khỏi đáy.
  assert.ok(Number(m[1]) >= 150, `bìa chỉ chừa ${m[1]}px, cần ≥ 150px`);
  const auto = tim(PR_CSS, '.cover.cover', laManHep, 'height');
  assert.equal(giaTri(auto.than, 'height'), 'auto', 'màn hẹp: bìa cao theo nội dung');
  assert.ok(auto.viTri > coSo.viTri, 'luật `height: auto` của màn hẹp phải đứng SAU chiều cao cơ sở');
});

test('Ôn tập: ô soạn mã không ngắt dòng, không để bàn phím viết hoa/tự sửa, chữ 16px', () => {
  const ta = PR_TSX.match(/<textarea\b[\s\S]*?\/>/);
  assert.ok(ta, 'không thấy <textarea> soạn mã');
  for (const [thuocTinh, gt] of [['wrap', 'off'], ['autoCapitalize', 'none'], ['autoCorrect', 'off'], ['spellCheck', '{false}']]) {
    assert.match(ta[0], new RegExp(`\\b${thuocTinh}=["{]?${gt.replace(/[{}]/g, '\\$&')}`), `<textarea> thiếu ${thuocTinh}=${gt}`);
  }
  const vung = tim(PR_CSS, '.codeEditorArea.codeEditorArea', khongMedia);
  assert.ok(vung, 'thiếu `.codeEditorArea.codeEditorArea` (nhân đôi để thắng `.ideTextarea` bất kể thứ tự nạp)');
  assert.equal(giaTri(vung.than, 'white-space'), 'pre');
  assert.equal(giaTri(vung.than, 'word-break'), 'normal');
  assert.ok(parseFloat(giaTri(vung.than, 'font-size')) >= 16, 'ô gõ dưới 16px: Safari iOS phóng to cả trang');
});

test('Ôn tập: thanh chọn câu đánh dấu câu đang làm và tự cuộn NGANG tới nó', () => {
  const soNut = (PR_TSX.match(/className=\{`\$\{dp\.stepBtn\}/g) ?? []).length;
  const soDanhDau = (PR_TSX.match(/aria-current=\{[^}]*'step'/g) ?? []).length;
  assert.ok(soNut >= 2, 'không thấy các nút của thanh chọn câu');
  assert.equal(soDanhDau, soNut, 'mọi nút của thanh chọn câu (cả "Tổng kết") phải mang aria-current khi đang chọn');
  assert.match(PR_TSX, /querySelector[^(]*\(\s*'\[aria-current="step"\]'\s*\)/);
  assert.match(PR_TSX, /\.scrollLeft\s*=/, 'cuộn bằng scrollLeft — scrollIntoView cuộn cả khung theo chiều dọc');
  assert.match(PR_TSX, /ref=\{stepperRef\}\s+className=\{dp\.stepperBar\}/);
});

const HS_CSS = luat(boChuThichCss(doc('components', 'profile', 'phone-profile.module.css')));
const HS_PAGE = boChuThichJs(doc('app', 'profile', 'page.tsx'));
const HS_VIEW = boChuThichJs(doc('components', 'profile', 'LofiPhoneProfile.tsx'));
const MOCKUP = boChuThichJs(doc('components', 'ui', 'LofiPhoneMockup.tsx'));
const laDienThoai = (m) => /max-width:\s*600px/.test(m) && laNgangThap(m.split(',').slice(1).join(','));

test('Hồ sơ: "Quay lại Bàn học" là MỘT liên kết cao ≥ 44px, không lồng <button> trong <a>', () => {
  const lienKet = HS_PAGE.match(/<Link\b[^>]*className=\{styles\.backLink\}[^>]*>([\s\S]*?)<\/Link>/);
  assert.ok(lienKet, 'không thấy liên kết quay lại');
  assert.doesNotMatch(lienKet[1], /<(button|LofiButton)\b/, '<button> trong <a> là HTML không hợp lệ, và vùng chạm của <a> chỉ cao 17px');
  const r = tim(HS_CSS, '.backLink', khongMedia, 'min-height');
  assert.ok(r && parseFloat(giaTri(r.than, 'min-height')) >= 44, '.backLink phải có min-height ≥ 44px ở MỌI khổ');
  assert.match(giaTri(r.than, 'display') ?? '', /flex/, 'liên kết inline không nhận min-height');
});

test('Hồ sơ trên điện thoại: bỏ khung điện thoại giả, nội dung không còn cuộn lồng', () => {
  assert.match(HS_VIEW, /<LofiPhoneMockup\b[^>]*className=\{styles\.phoneMock\}[^>]*screenClassName=\{styles\.phoneScreenFlat\}/);
  // Selector cấu trúc dựa vào hình dạng của LofiPhoneMockup: trang trí là con trực tiếp
  // `aria-hidden`, thân máy là con chứa <img>. Đổi cấu trúc đó thì luật dưới thành vô hiệu.
  assert.match(MOCKUP, /\{showGlow && <div className=\{styles\.phoneGlow\} aria-hidden="true" \/>\}/);
  assert.match(MOCKUP, /<div className=\{styles\.phoneBody\}>\s*(?:\{\s*\}\s*)*<img\b/);
  assert.match(MOCKUP, /<div className=\{`\$\{styles\.phoneScreen\} \$\{screenClassName\}`\.trim\(\)\}>\s*\{header && <div[^>]*>\{header\}<\/div>\}\s*<div className=\{styles\.phoneContent\}>/);

  const dt = HS_CSS.filter((l) => laDienThoai(l.media));
  assert.ok(dt.length > 0, 'thiếu khối @media (max-width: 600px), (orientation: landscape) and (max-height: ≤560px)');
  const lay = (sel) => dt.filter((l) => l.sel.includes(sel)).at(-1);
  assert.equal(giaTri(lay('.phoneMock > [aria-hidden=\'true\']').than, 'display'), 'none');
  assert.equal(giaTri(lay('.phoneMock > div > img').than, 'display'), 'none');
  const than = lay('.phoneMock > div:has(> img)');
  assert.equal(giaTri(than.than, 'height'), 'auto');
  assert.equal(giaTri(than.than, 'aspect-ratio'), 'auto');
  const man = lay('.phoneScreenFlat.phoneScreenFlat');
  assert.equal(giaTri(man.than, 'position'), 'static', 'màn hình giả `absolute` 80% × 87% là nguồn của vùng nội dung 79–110px');
  assert.equal(giaTri(man.than, 'height'), 'auto');
  assert.equal(giaTri(lay('.phoneScreenFlat > div:last-child').than, 'overflow'), 'visible', 'hết cuộn lồng');
  const trang = lay('.profilePageWrap');
  assert.equal(giaTri(trang.than, 'overflow-x'), 'clip', 'trang không được rộng hơn màn (đo 404 > 390)');
  assert.equal(giaTri(lay('.modalOverlay').than, 'position'), 'fixed', 'hộp thoại căn theo cửa sổ, không theo thẻ cao ~900px');
});

test('Hồ sơ: đích chạm 44px trên màn cảm ứng, ô đổi tên 16px', () => {
  const cam = HS_CSS.filter((l) => laCamUng(l.media));
  for (const sel of ['.tabs.tabs > button', '.renameTriggerBtn', '.renameSaveBtn', '.renameCancelBtn', '.resetCourseBtn', '.modalCancelBtn', '.modalConfirmBtn']) {
    const r = cam.filter((l) => l.sel.includes(sel) && giaTri(l.than, 'min-height')).at(-1);
    assert.ok(r && parseFloat(giaTri(r.than, 'min-height')) >= 44, `${sel} thiếu min-height ≥ 44px trên màn cảm ứng`);
  }
  assert.match(HS_VIEW, /<LofiTabs\s+className=\{styles\.tabs\}/);
  const o = tim(HS_CSS, '.renameInput', khongMedia, 'font-size');
  assert.ok(parseFloat(giaTri(o.than, 'font-size')) >= 16, 'ô gõ dưới 16px: Safari iOS phóng to cả trang');
});

test('Khảo sát: nút "Tiếp theo / Nộp bài" cao ≥ 44px trên màn cảm ứng', () => {
  const view = boChuThichJs(doc('components', 'onboarding', 'OnboardingSurveyView.tsx'));
  assert.match(view, /className=\{styles\.nextBtn\}\s+onClick=\{handleNextOrSubmit\}/);
  const css = luat(boChuThichCss(doc('components', 'onboarding', 'onboarding-survey.module.css')));
  const r = css.filter((l) => laCamUng(l.media) && l.sel.includes('.nextBtn.nextBtn')).at(-1);
  assert.ok(r && parseFloat(giaTri(r.than, 'min-height')) >= 44);
});

test('Ôn tập màn hẹp: thanh chọn câu mờ ở mép còn nút bị khuất; nhãn "Câu trước / tiếp theo" không gãy dòng', () => {
  assert.match(PR_TSX, /bar\.dataset\.moreRight\s*=/, 'DailyPracticeView phải ghi cờ mép phải theo vị trí cuộn');
  assert.match(PR_TSX, /bar\.dataset\.moreLeft\s*=/, 'DailyPracticeView phải ghi cờ mép trái theo vị trí cuộn');
  assert.match(PR_TSX, /addEventListener\('scroll', capNhat/);
  const phai = tim(PR_CSS, ".stepperBar[data-more-right='true']", laManHep, 'mask-image');
  const trai = tim(PR_CSS, ".stepperBar[data-more-left='true']", laManHep, 'mask-image');
  assert.ok(phai && /transparent\s*\)$/.test(giaTri(phai.than, 'mask-image')), 'mép phải phải mờ về trong suốt');
  assert.ok(trai && /^linear-gradient\(to right,\s*transparent/.test(giaTri(trai.than, 'mask-image')), 'mép trái phải mờ từ trong suốt');
  const nhan = tim(PR_CSS, '.navBtn.navBtn', laManHep, 'white-space');
  assert.equal(nhan && giaTri(nhan.than, 'white-space'), 'nowrap', 'đo ở 360px: "Câu tiếp theo >" gãy hai dòng');
});

test('Hồ sơ máy tính bảng: khung điện thoại co về bề ngang máy, đốm sao trang trí không thò khỏi mép trang', () => {
  // right: -8% của một khung rộng 100% trang = thò 42–66px ra ngoài (main 816/768 ở 768×1024).
  const coSo = tim(HS_CSS, '.phoneMock', khongMedia, 'width');
  assert.equal(coSo && giaTri(coSo.than, 'width'), 'fit-content');
  const dt = HS_CSS.filter((l) => laDienThoai(l.media) && l.sel.includes('.phoneMock') && giaTri(l.than, 'width')).at(-1);
  assert.equal(dt && giaTri(dt.than, 'width'), '100%', 'điện thoại (bỏ khung): khung chứa phải rộng 100% lại');
  assert.ok(dt.viTri > coSo.viTri, 'luật 100% của điện thoại phải đứng SAU fit-content');
});
