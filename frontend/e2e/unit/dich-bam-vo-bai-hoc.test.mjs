import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import { moiRule, px, phanTram, selCua } from './_css-rule.mjs';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

const TEP = [
  'src/components/lesson-chrome/LessonChrome.module.css',
  'src/components/python-studio/studio-chrome.module.css',
  'src/components/lesson-chrome/exercises/exercises.module.css',
  'src/app/ide/ide.module.css',
  'src/components/code-visualizer/CodeVisualizer.module.css',
  'src/components/python-studio/review-quiz.module.css',
  'src/components/lesson-chrome/ShellB.module.css',
  'src/components/python-studio/consent-banner.module.css',
  'src/app/error.module.css',
  'src/components/SiteHeader.module.css',
  'src/components/ThemePicker.module.css',
  'src/components/bookshelf/bookshelf.module.css',
  'src/components/ui/lofi-ui.module.css',
  'src/components/auth/auth.module.css',
  'src/components/dai-thien-van/phong-quan-trac.module.css',
  'src/components/dai-thien-van/vu-tru.module.css',
  'src/components/lo-trinh/lo-trinh.module.css',
  'src/components/lo-trinh/cua-ban.module.css',
  'src/components/du-an/du-an.module.css',
  'src/components/auth/loi-moi-dang-nhap.module.css',
  'src/components/auth/hoi-du-lieu-cu.module.css',
  'src/components/du-an/nam-buoc.module.css',
  'src/components/man-chao/man-chao.module.css',
  'src/components/bookshelf/cover-stage.module.css',
  'src/components/bookshelf/book.module.css',
  'src/components/bookshelf/shell.module.css',
  'src/components/code-input/code-input.module.css',
  'src/components/snow/snow.css',
  'src/components/bat-loi-ai/bat-loi-ai.module.css',
  'src/components/ho-so/ho-so.module.css',
  'src/components/thu-hong/thu-hong.module.css',
  'src/components/du-an/the-goi-y.module.css',
  'src/components/cup/cup.module.css',
];

const TEP_NGOAI_TAM = {
  'src/components/goc-hoc/scene.css':
    'Cảnh Góc học ở trang chủ. Ràng buộc đứng của vòng lặp nói thẳng KHÔNG đầu '
    + 'tư vào Góc học / minigame / leaderboard (nghiên cứu kết luận bằng chứng '
    + 'hướng âm hoặc không có), nên đo và sửa đích bấm ở đó là mở lại một phạm vi '
    + 'đã đóng. 3 rule: `button` trần, `.snote` (đã có height 51px), `#hotHit .o`.',
  'src/components/python-studio/studio.module.css':
    'PythonStudio — component đã khai CHẾT-MÀ-GIỮ ở `check-tai-nguyen-chet.mjs` '
    + 'từ vòng #142 (0 đường tới: `/lesson/python` trả 404 ở MỌI tham số). Sửa CSS '
    + 'của một component không ai tới là việc không có người dùng; lời khai ở cổng '
    + 'tài nguyên chết đã mang sẵn việc thứ (4) là nâng hai ô gõ lên 16px, nên '
    + 'ngày hồi sinh thì cả hai việc nằm cùng một chỗ. 2 rule: `.studio button`, '
    + '`.choice`.',
};
const CSS = readFileSync(join(GOC, TEP[0]), 'utf8');

const SAN = 44;

const CHUA_DO = {
};

const KHONG_CO_DUONG_TOI = {
  '.panel summary':
    'SandboxScreen.tsx:127 và :148 — hai `<details>` đọc `four?.contracts` và '
    + '`four?.files`. Đếm MỌI khoá `step_4` của hai gói: pe-da phát `contracts` '
    + '0/179 và `files` 0/179, còn pe-v4 (đã ẩn) phát 44/48 và 11/48. Nên hai '
    + 'panel ấy chưa bao giờ hiện cho một người học nào — cùng hạng `.toggleBtn`, '
    + 'không phải "chưa đo". ĐỪNG lẫn với `contract` SỐ ÍT (52/179 bài pe-da): '
    + 'đó là hợp đồng ca chấm, và tra nhầm nó là kết luận panel hiện ở 52 bài. '
    + 'Bề mặt tối này nay có một mục trong `scripts/ban-do-tinh-nang.mjs`, nên '
    + '`check-duong-toi.mjs` sẽ đỏ vào ngày build phát một trong hai khoá.',
  '.toggleBtn':
    'TrueFalse.tsx, và người dùng duy nhất của nó là `TrueFalseGame.tsx` — một '
    + 'màn mini-game của pe-v4. Đo trên bản dựng: khoá 179 bài chỉ phát ra '
    + '`step_2.mcq` (179) và `step_2.practice` (179), KHÔNG khoá game nào — tức '
    + '0/179 bài có màn ấy. Cùng hạng với nút "Thử ngay trong IDE" ở màn '
    + 'brief/explain mà `check-duong-toi.mjs` đã khai là còn tối. Vẫn giữ mã, vì '
    + 'ngày pe-v4 bật lại thì nó sống.',
  '.theoryFigure figcaption a':
    'TheoryScreen.tsx:21 (hàm Figure) — chú thích hình của màn `theory`, đọc `step_1.theory`. '
    + 'Đếm bản dựng: 0/179 bài pe-da phát khoá đó (step_1 chỉ có `read` và `context`), còn pe-v4 '
    + 'đã ẩn có. Là thẻ `a` INLINE nên `min-height` không áp được: ngày màn này sống lại, bản sửa '
    + 'phải là `display: inline-block` + padding, một quyết định khác hẳn việc gieo một dòng sàn.',
};

const NGOAI_TAM = {
  'button.segment':
    'Đoạn thanh tiến độ: 15 đoạn cho 15 màn, mà 15 đích 44px cần 660px trong khi '
    + 'khổ 390 chỉ có 358px khả dụng — nên sàn này BẤT KHẢ ở đây, không phải chưa '
    + 'làm. Bản sửa đã có là `::after { inset: -9px 0 }` nới vùng chạm theo chiều '
    + 'DỌC: đo trên production ra 11×24 (rect chỉ 11×6). Trục ngang vẫn 11px và đó '
    + 'là việc THIẾT KẾ (một bộ chọn màn riêng cho điện thoại), không phải một dòng '
    + 'CSS. Và có đường đi tương đương: nút "Quay lại" lùi từng màn.',
  '.vat':
    'Một phần của bản vẽ hệ thống: nhóm SVG nên `min-height` không có tác dụng, vùng bấm là `<rect class=vungBam>` '
    + '80×84 đơn vị. Đo ở khổ 390 trên Chromium 22/12/2026: 50×53px.',
  '.viec':
    'Một việc trong sơ đồ use case: nhóm SVG, vùng bấm là `<rect class=vungViec>` cao bằng cả hàng. Đo ở khổ 390 '
    + 'trên Chromium 22/12/2026, năm việc: 130×48px.',
};



function hieuLuc(rules, sel, prop) {
  let v = null;
  for (const r of rules) {
    if (!r.sels.includes(sel)) continue;
    const co = px(r.than, prop) ?? (phanTram(r.than, prop) ? Infinity : null);
    if (co === null) continue;
    if (r.media === null) { if (v === null) v = co; } else if (/max-width/.test(r.media)) v = co;
  }
  return v;
}

test('đích bấm: phép đọc tìm được file và các rule (tự kiểm)', () => {
  assert.ok(CSS.length > 3000, `LessonChrome.module.css chỉ ${CSS.length} byte`);
  const rules = moiRule(CSS);
  assert.ok(rules.length >= 40, `phép duyệt rule trượt, chỉ thấy ${rules.length}`);
  const bam = rules.filter((r) => /cursor\s*:\s*pointer/.test(r.than));
  assert.ok(bam.length >= 4, `chỉ thấy ${bam.length} rule \`cursor: pointer\` — trượt?`);
  assert.deepEqual(
    selCua('\n.a,\n.b c {'.replace(' {', '')), ['.a', '.b c'],
    'selCua đánh rơi selector — rule nhiều tên sẽ lọt khỏi phép quét',
  );
});

test('đích bấm: VỎ BÀI HỌC — nghiêm hơn, chỉ NGOAI_TAM miễn được', () => {
  const rules = moiRule(CSS);
  const loi = [];
  const dat = [];
  for (const r of rules) {
    if (!/cursor\s*:\s*pointer/.test(r.than)) continue;
    for (const sel of r.sels) {
      const cao = hieuLuc(rules, sel, 'min-height') ?? hieuLuc(rules, sel, 'height');
      const rong = hieuLuc(rules, sel, 'min-width') ?? hieuLuc(rules, sel, 'width');
      const duSan = cao !== null && cao >= SAN && rong !== null && rong >= SAN;
      if (NGOAI_TAM[sel]) { if (duSan) dat.push({ sel, cao, rong }); continue; }
      if (!duSan) {
        loi.push(`\`${sel}\`: cao ${cao ?? 'KHÔNG KHAI'}, rộng ${rong ?? 'KHÔNG KHAI'}`);
      }
    }
  }
  assert.deepEqual(
    loi, [],
    `đích bấm dưới sàn ${SAN}px, hoặc KHÔNG được khai báo bảo đảm. Bề rộng do nội `
    + 'dung quyết thì `height` không bảo đảm được nó — thêm `min-width`. Nếu sàn '
    + 'thật sự bất khả ở đó thì thêm một mục vào NGOAI_TAM kèm lý do ĐO ĐƯỢC.\n   '
    + loi.join('\n   '),
  );
  assert.deepEqual(
    dat, [],
    'NGOẠI LỆ ĐÃ LỖI THỜI: mục dưới nay đã đạt sàn, gỡ nó khỏi NGOAI_TAM — một '
    + 'danh sách chỉ dài ra sẽ thành chỗ giấu rác.\n   '
    + dat.map((d) => `\`${d.sel}\`: ${d.rong}×${d.cao}`).join('\n   '),
  );
});

test('đích bấm: ngoại lệ phải NÓI RA lý do, và lý do phải mang số đo', () => {
  const ten = Object.keys(NGOAI_TAM);
  assert.ok(ten.length >= 1, 'danh sách ngoại lệ rỗng — nếu đúng thì gỡ ca này');
  for (const t of ten) {
    const vi = NGOAI_TAM[t];
    assert.ok(vi.length > 120, `lý do cho \`${t}\` quá ngắn để kiểm được`);
    assert.match(vi, /\d/, `lý do cho \`${t}\` không có số đo nào`);
    assert.ok(
      TEP.some((p) => moiRule(readFileSync(join(GOC, p), 'utf8')).some((r) => r.sels.includes(t))),
      `NGOAI_TAM khai \`${t}\` nhưng file không còn rule nào có selector đó`,
    );
  }
});

test('đích bấm: `.closeBtn` không quay về 40px', () => {
  const rules = moiRule(CSS);
  const c = hieuLuc(rules, '.closeBtn', 'height');
  const r = hieuLuc(rules, '.closeBtn', 'width');
  assert.ok(c >= SAN && r >= SAN, `.closeBtn nay ${r}×${c}, dưới sàn ${SAN}px`);
});

test('đích bấm: MỌI tệp trong `TEP` — mọi rule `cursor: pointer` đạt sàn hoặc được KHAI', () => {
  const loi = [];
  const datMaKhai = [];
  const thay = new Set();
  for (const tep of TEP) {
    const van = readFileSync(join(GOC, tep), 'utf8');
    const rules = moiRule(van);
    for (const r of rules) {
      if (!/cursor\s*:\s*pointer/.test(r.than)) continue;
      for (const sel of r.sels) {
      thay.add(sel);
      const cao = hieuLuc(rules, sel, 'min-height') ?? hieuLuc(rules, sel, 'height');
      const rong = hieuLuc(rules, sel, 'min-width') ?? hieuLuc(rules, sel, 'width');
      const rongAnDinh = hieuLuc(rules, sel, 'width');
      const doiCaHaiTruc = tep === TEP[0];
      const duSan = cao !== null && cao >= SAN
        && (!doiCaHaiTruc || (rong !== null && rong >= SAN))
        && (rongAnDinh === null || rongAnDinh >= SAN);
      const khai = NGOAI_TAM[sel] ? 'NGOAI_TAM'
        : CHUA_DO[sel] ? 'CHUA_DO'
          : KHONG_CO_DUONG_TOI[sel] ? 'KHONG_CO_DUONG_TOI' : null;
      if (khai) { if (duSan) datMaKhai.push(`${sel} (${khai})`); continue; }
      if (!duSan) {
        loi.push(`${tep.split('/').pop()} \`${sel}\`: cao ${cao ?? 'KHÔNG KHAI'}`
          + (doiCaHaiTruc ? `, rộng ${rong ?? 'KHÔNG KHAI'}` : '')
          + (rongAnDinh !== null && rongAnDinh < SAN ? `, KHAI \`width: ${rongAnDinh}px\`` : ''));
      }
      }
    }
  }
  assert.deepEqual(
    loi, [],
    `đích bấm dưới sàn ${SAN}px, hoặc KHÔNG được khai báo bảo đảm. Kích thước đến `
    + 'từ `padding` + nội dung thì không gì bảo đảm nó — thêm `min-height: 44px`. '
    + 'Nếu chưa đo được trên thiết bị thì thêm vào CHUA_DO (nợ), KHÔNG nói nó '
    + 'đạt.\n   ' + loi.join('\n   '),
  );
  assert.deepEqual(
    datMaKhai, [],
    'KHAI ĐÃ LỖI THỜI: mục dưới nay đã đạt sàn bằng khai báo, gỡ nó khỏi danh '
    + 'sách — CHUA_DO chỉ được NGẮN ĐI.\n   ' + datMaKhai.join('\n   '),
  );
  assert.ok(thay.size >= 24, `chỉ thấy ${thay.size} selector \`cursor: pointer\` trên cả năm file`);
  for (const [ten, ds] of [['CHUA_DO', CHUA_DO], ['KHONG_CO_DUONG_TOI', KHONG_CO_DUONG_TOI]]) {
    for (const [s, vi] of Object.entries(ds)) {
      assert.ok(thay.has(s), `${ten} khai \`${s}\` nhưng không file nào còn rule đó`);
      assert.ok(vi.length > 80, `${ten}['${s}'] thiếu lý do đủ để kiểm`);
      assert.match(vi, /\.tsx|\.mjs/, `${ten}['${s}'] không nói ra tệp nào dựng nó`);
    }
  }
  for (const [s, vi] of Object.entries(KHONG_CO_DUONG_TOI)) {
    assert.match(
      vi, /\b0\/\d+/,
      `KHONG_CO_DUONG_TOI['${s}'] phải mang số đo dạng 0/<n> — một tỉ lệ khác 0 `
      + 'nghĩa là nó CÓ đường tới, tức nó thuộc một hạng khác.',
    );
  }
});

test('đích bấm: ĐỘ PHỦ trên toàn `src/` — mọi tệp có đích bấm phải được phủ hoặc KHAI', () => {
  const tep = [];
  const walk = (d) => {
    for (const e of readdirSync(join(GOC, d), { withFileTypes: true })) {
      const p = `${d}/${e.name}`;
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".css")) tep.push(p);
    }
  };
  walk("src");
  assert.ok(tep.length >= 10, `phép duyệt CSS trượt, chỉ thấy ${tep.length} tệp`);

  const chongNhau = TEP.filter((p) => TEP_NGOAI_TAM[p]);
  assert.deepEqual(
    chongNhau, [],
    "TỆP NẰM TRONG CẢ HAI DANH SÁCH. `TEP` nghĩa là \"cổng VERIFY từng rule của "
    + "tệp này\", `TEP_NGOAI_TAM` nghĩa là \"cổng KHÔNG xét tệp này\" — chọn một. "
    + "Phủ thì mạnh hơn khai, nên gỡ dòng khai đi.\n   " + chongNhau.join("\n   "),
  );

  let tongRule = 0;
  let phuRule = 0;
  const chuaKhai = [];
  const khaiMaHetBam = [];
  for (const p of tep) {
    const rules = moiRule(readFileSync(join(GOC, p), "utf8"));
    const n = rules.filter((r) => /cursor\s*:\s*pointer/.test(r.than))
      .reduce((s, r) => s + r.sels.length, 0);
    if (!n) {
      if (TEP_NGOAI_TAM[p]) khaiMaHetBam.push(p);
      continue;
    }
    tongRule += n;
    if (TEP.includes(p)) phuRule += n;
    else if (!TEP_NGOAI_TAM[p]) chuaKhai.push(`${p} (${n} rule)`);
  }

  assert.deepEqual(
    chuaKhai, [],
    "TỆP CÓ ĐÍCH BẤM MÀ KHÔNG PHỦ LẪN KHÔNG KHAI. Thêm nó vào `TEP` (rồi mỗi "
    + "rule phải đạt sàn hoặc vào một danh sách khai), hoặc thêm một dòng lý do "
    + "vào `TEP_NGOAI_TAM`. Im lặng ở đây là thứ làm \"0 lỗi\" đọc được thành "
    + "\"mọi đích bấm đã đạt\".\n   " + chuaKhai.join("\n   "),
  );
  assert.deepEqual(
    khaiMaHetBam, [],
    "NGOẠI LỆ ĐÃ LỖI THỜI: tệp dưới nay không còn `cursor: pointer` nào, gỡ nó "
    + "khỏi `TEP_NGOAI_TAM`.\n   " + khaiMaHetBam.join("\n   "),
  );
  assert.ok(
    phuRule >= 38,
    `cổng chỉ còn phủ ${phuRule}/${tongRule} rule — sàn độ phủ CHỈ ĐƯỢC NÂNG`,
  );
});

test('đích bấm: năm nút đã đo không quay về dưới sàn', () => {
  const CU = {
    '.chip': [24, 2], '.runBtn': [37, 2], '.optionCard': [53, 2],
    '.traceOpen': [34, 1], '.tracePredictGo': [36, 1],
    '.practiceReveal': [37, 1], '.onGianCachNut': [43, 1],
    '.practiceRun': [38, 1],
    '.onGianCachTiep': [36, 1],
    '.select': [42, 3], '.run': [42, 3], '.stop': [42, 3],
    '.restoredAction': [31, 3], '.restoredClose': [26, 3],
    '.ctrl': [36, 4], '.start': [38, 4], '.scrub': [16, 4],
    '.detail summary': [16, 4],
    '.toast button': [18, 1], '.awards button': [39, 1],
    '.resetLink': [16, 1], '.answerKeyHead': [20, 1],
    '.phuongAn': [43, 5],
  };
  for (const [sel, [cu, i]] of Object.entries(CU)) {
    const tep = TEP[i];
    const rules = moiRule(readFileSync(join(GOC, tep), 'utf8'));
    const cao = hieuLuc(rules, sel, 'min-height') ?? hieuLuc(rules, sel, 'height');
    assert.ok(
      cao !== null && cao >= SAN,
      `\`${sel}\` nay khai cao ${cao ?? 'KHÔNG GÌ'} — đo trên production nó cao `
      + `${cu}px khi chưa có sàn. Đừng gỡ \`min-height: 44px\`.`,
    );
  }
});

test('hộp thông báo: nút × khai CẢ min-width lẫn min-height ≥ 44px', () => {
  const css = readFileSync(join(GOC, 'src/components/python-studio/studio-chrome.module.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const r = moiRule(css).find((x) => x.media === null && x.sels.includes('.toast button'));
  assert.ok(r, 'không tìm thấy rule `.toast button`');
  for (const k of ['min-width', 'min-height']) {
    const m = new RegExp(String.raw`(?:^|[;\s])${k}\s*:\s*(\d+)px`).exec(r.than);
    assert.ok(m && Number(m[1]) >= 44, `\`.toast button\` thiếu ${k} ≥ 44px — dấu × chỉ rộng ~11px nếu không có`);
  }
});
