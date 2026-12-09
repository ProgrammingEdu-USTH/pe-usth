/**
 * BÌA SÁCH VẼ CHÒM (`lib/dai-thien-van/bia-chom.ts`, `BiaChom.tsx`, nhánh "Đài thiên văn" của `BookshelfCabinet`).
 *
 * Canh: (1) số chấm quanh mỗi sao = số bài thật của học phần; (2) tiến độ chưa biết thì KHÔNG có chấm vàng, không có
 * số 0 thay cho "—", không nút "Bắt đầu"; (3) lofi không đổi — markup cũ còn nguyên và ảnh bìa lofi không được tải cho
 * người xem đài; (4) hai nút dưới bìa không lồng trong liên kết của cuốn sách; (5) da bìa khớp token của theme.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { DA_BIA, dongSo, dungBia, hat, nhanBia, nutChinh, soXong } from '../../src/lib/dai-thien-van/bia-chom.ts';
import { THONG_SO_KHOA } from '../../src/lib/dai-thien-van/dang-chom.ts';
import { boChuThich, moiRule } from './_css-rule.mjs';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const doc = (p) => readFileSync(`${GOC}${p}`, 'utf8').replace(/\r\n/g, '\n');
const json = (p) => JSON.parse(doc(p));

/** Bốn khoá như danh mục Tủ sách dựng ra: học phần → bài, mỗi bài một số thứ tự 1-based trong cả khoá. */
function bonKhoa() {
  const py = json('src/lib/curricula.json').CURRICULA.python_advanced.modules;
  const tinh = json('src/lib/doc-courses.json');
  let no = 0;
  const python = py.map((m) => ({ lessons: m.lessons.map(() => ({ no: (no += 1) })) }));
  const tu = (id) => tinh[id].modules.map((m) => ({ lessons: m.lessons.map((l) => ({ no: l.no })) }));
  return [
    { slug: 'python', chom: python, lessonBaseHref: '/lesson/python_advanced' },
    { slug: 'sql', chom: tu('database'), lessonBaseHref: '/lesson/database' },
    { slug: 'database-advanced', chom: tu('database_advanced'), lessonBaseHref: '/lesson/database_advanced' },
    { slug: 'machine-learning', chom: tu('machine_learning'), lessonBaseHref: '/lesson/machine_learning' },
  ];
}
const KHOA = bonKhoa();
const soBai = (k) => k.chom.reduce((s, c) => s + c.lessons.length, 0);
const cach = (a, b) => Math.hypot(a.cx - b.cx, a.cy - b.cy);

test('số chấm quanh mỗi sao bằng số bài của học phần đó, ở cả bốn khoá', () => {
  for (const k of KHOA) {
    const bia = dungBia(k.slug, k.chom, null);
    assert.equal(bia.sao.length, k.chom.length, `${k.slug}: số sao ≠ số học phần`);
    assert.equal(bia.cham.length, soBai(k), `${k.slug}: tổng chấm ≠ tổng bài`);
    // chấm được sinh theo thứ tự học phần: cắt dãy theo số bài rồi đo khoảng cách tới sao của học phần ấy
    let vao = 0;
    k.chom.forEach((hp, mi) => {
      const nhom = bia.cham.slice(vao, vao + hp.lessons.length);
      vao += hp.lessons.length;
      assert.equal(nhom.length, hp.lessons.length, `${k.slug} học phần ${mi + 1}`);
      for (const c of nhom) {
        const d = cach(c, bia.sao[mi]);
        // vòng 12 → 28, trừ làm tròn 0,1 mỗi toạ độ
        assert.ok(d >= 11.7 && d <= 28.3, `${k.slug} học phần ${mi + 1}: chấm cách sao ${d.toFixed(1)}`);
      }
    });
    assert.equal(vao, bia.cham.length);
  }
  // Python: 179 bài (đọc từ giáo trình thật, không ghi cứng) và sàn để bộ đọc hỏng thì ca này không xanh vì rỗng.
  assert.ok(soBai(KHOA[0]) >= 100, `chỉ đọc được ${soBai(KHOA[0])} bài Python`);
  assert.equal(dungBia('python', KHOA[0].chom, null).cham.length, soBai(KHOA[0]));
});

test('chưa biết tiến độ: 0 chấm vàng, dòng số in "—" chứ không in 0, và nút không nói "Bắt đầu"', () => {
  for (const k of KHOA) {
    const bia = dungBia(k.slug, k.chom, null);
    assert.equal(bia.soVang, 0);
    assert.equal(bia.cham.filter((c) => c.xong).length, 0, `${k.slug}: có chấm vàng khi chưa biết tiến độ`);
  }
  const chua = { source: 'unknown', completedNos: [], currentLessonNo: null };
  assert.equal(soXong(chua), null);
  const dong = dongSo(11, 179, soXong(chua));
  assert.match(dong, /đã xong —$/);
  assert.doesNotMatch(dong, /đã xong 0/);
  // đã đọc được và thật sự là 0 bài thì là số 0, không phải "—"
  assert.match(dongSo(11, 179, soXong({ source: 'api', completedNos: [], currentLessonNo: null })), /đã xong 0$/);
  assert.deepEqual(nutChinh(KHOA[0], chua), { nhan: 'Vào khoá', href: '/lesson/python_advanced' });
});

test('chấm vàng là đúng những bài đã xong, theo SỐ THỨ TỰ bài chứ không phải "n chấm đầu"', () => {
  const k = KHOA[0];
  const xong = new Set([1, 2, 5, 99999]); // 99999 không phải bài nào của khoá
  const bia = dungBia(k.slug, k.chom, xong);
  assert.equal(bia.soVang, 3);
  const vang = bia.cham.map((c, i) => (c.xong ? i + 1 : 0)).filter(Boolean);
  assert.deepEqual(vang, [1, 2, 5], 'học nhảy cóc: chấm thứ 3 và 4 vẫn trắng');
  // bài thứ 20 nằm ở học phần 2: chấm vàng của nó phải là chấm của học phần 2, không phải học phần 1
  const hp1 = k.chom[0].lessons.length;
  assert.ok(hp1 < 20, 'giáo trình đổi: chọn bài khác để thử');
  const b20 = dungBia(k.slug, k.chom, new Set([20]));
  assert.equal(b20.cham.findIndex((c) => c.xong), 19);
  assert.ok(cach(b20.cham[19], b20.sao[1]) < 29, 'chấm của bài 20 phải quanh sao của học phần 2');
});

test('bìa tất định: cùng giáo trình và tiến độ thì cùng bìa; mỗi khoá một hạt nên chấm không giống nhau', () => {
  const k = KHOA[0];
  assert.deepEqual(dungBia(k.slug, k.chom, null), dungBia(k.slug, k.chom, null));
  const a = hat(5);
  const b = hat(5);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  // Độ lệch của hai chấm đầu so với sao đầu (vị trí sao khác nhau giữa các khoá, nên chỉ độ lệch mới lộ ra hạt; hai chấm vì
  // học phần đầu của Database chỉ có 2 bài, chấm thứ ba đã nằm quanh sao khác). Toạ độ
  // làm tròn 0,1 nên hai khoá cùng hạt vẫn lệch nhau chút ít: ngưỡng 1 đơn vị tách "cùng hạt" khỏi "khác hạt".
  const lech = (kk) => {
    const b = dungBia(kk.slug, kk.chom, null);
    return b.cham.slice(0, 2).map((c) => [c.cx - b.sao[0].cx, c.cy - b.sao[0].cy]);
  };
  for (let i = 0; i < KHOA.length; i += 1) {
    for (let j = i + 1; j < KHOA.length; j += 1) {
      const [a, b] = [lech(KHOA[i]), lech(KHOA[j])];
      const xa = Math.max(...a.map((p, n) => Math.hypot(p[0] - b[n][0], p[1] - b[n][1])));
      assert.ok(xa > 1, `${KHOA[i].slug} và ${KHOA[j].slug} chung hạt rải chấm (lệch tối đa ${xa.toFixed(2)})`);
    }
  }
  for (const kk of KHOA) for (const c of dungBia(kk.slug, kk.chom, null).cham) assert.ok(Number.isFinite(c.cx) && Number.isFinite(c.cy));
});

test('nhãn trên đuôi bìa, dòng số và nút chính đọc đúng số thật', () => {
  assert.equal(nhanBia('python', 11), 'PY · 11 HỌC PHẦN');
  assert.equal(nhanBia('sql', 13), 'DB · 13 HỌC PHẦN');
  assert.equal(nhanBia('database-advanced', 12), 'DA · 12 HỌC PHẦN');
  assert.equal(nhanBia('machine-learning', 6), 'ML · 6 HỌC PHẦN');
  assert.equal(dongSo(11, 179, 9), '11 học phần · 179 bài · đã xong 9');
  const k = KHOA[0];
  const khoa = { lessonBaseHref: k.lessonBaseHref, lessonCount: soBai(k) };
  const api = (completedNos, currentLessonNo) => ({ source: 'api', completedNos, currentLessonNo });
  assert.deepEqual(nutChinh(khoa, api([], null)), { nhan: 'Bắt đầu', href: '/lesson/python_advanced?lesson=0' });
  assert.deepEqual(nutChinh(khoa, api([1, 2, 3], 4)), { nhan: 'Học tiếp', href: '/lesson/python_advanced?lesson=3' });
  const het = Array.from({ length: soBai(k) }, (_, i) => i + 1);
  assert.deepEqual(nutChinh(khoa, api(het, null)), { nhan: 'Ôn lại', href: '/lesson/python_advanced?lesson=0' });
});

// ── markup ──────────────────────────────────────────────────────────────────
const BIA = doc('src/components/bookshelf/BiaChom.tsx');
const ART = doc('src/components/bookshelf/BookCoverArt.tsx');
const TU = doc('src/components/bookshelf/BookshelfCabinet.tsx');
const CSS_TEP = doc('public/static/css/bookshelf-thien-van.css');
const CONG = 'html[data-theme="thien-van"][data-tv-dot="2"]:has([data-tv-surface="2"][data-tu-sach])';
const RULE = moiRule(CSS_TEP);
const than = (sel) => RULE.filter((r) => r.media === null && r.sels.includes(sel)).map((r) => r.than).join('\n');
const khaiBao = (t) => Object.fromEntries([...t.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));

const tuyen = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const sang = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * tuyen((n >> 16) & 255) + 0.7152 * tuyen((n >> 8) & 255) + 0.0722 * tuyen(n & 255);
};
const tuongPhan = (a, b) => (Math.max(sang(a), sang(b)) + 0.05) / (Math.min(sang(a), sang(b)) + 0.05);

test('da bìa của SVG trùng token của theme; chữ #FFF8EA trên tấm nhãn và dải đuôi đạt AA', () => {
  assert.deepEqual(Object.keys(DA_BIA).sort(), Object.keys(THONG_SO_KHOA).sort());
  for (const [slug, [, giua, sau]] of Object.entries(DA_BIA)) {
    const t = khaiBao(than(`${CONG} [data-tu-sach] [data-course="${slug}"]`) || than(`${CONG} [data-course="${slug}"]`));
    assert.equal(t['--bs-cover']?.toUpperCase(), giua, `${slug}: đổi --bs-cover thì phải đổi DA_BIA`);
    assert.equal(t['--bs-cover-deep']?.toUpperCase(), sau, `${slug}: đổi --bs-cover-deep thì phải đổi DA_BIA`);
    assert.ok(tuongPhan('#FFF8EA', sau) >= 4.5, `${slug}: chữ trên tấm nhãn ${sau}`);
  }
});

test('BiaChom: không có chữ trong SVG, ẩn khỏi cây truy cập, tấm nhãn đúng y=464 và dải đuôi y=700 mà CSS chữ đã đặt', () => {
  assert.doesNotMatch(BIA, /<text|<image|<script|<foreignObject|filter=/, 'bìa chỉ là hình');
  assert.match(BIA, /viewBox="0 0 651 900"/);
  assert.match(BIA, /aria-hidden="true"/);
  // hai bản của cùng một bìa (trên kệ và cuốn bay ra giữa màn) cùng nằm trong tài liệu: id gradient phải riêng từng bản
  assert.match(BIA, /useId\(\)/);
  assert.doesNotMatch(BIA, /id="(?:da|giay|nguc|kep)-/, 'id gradient ghi cứng thì hai bản chung id');
  assert.match(BIA, /<rect x="108" y="464" width="408" height="224"/);
  assert.match(BIA, /<rect x="46" y="700" width="552" height="106"/);
  // CSS đặt tên khoá và nhãn vào hai dải này (bookshelf-thien-van.css); đổi tấm nhãn là chữ nằm lệch ra ngoài
  assert.match(than(`${CONG} [data-bia]:not([data-bia="soon"]) strong`), /margin: auto 0 calc\(20\.1cqw/);
});

test('lofi không đổi: ảnh bìa vẫn là <img> NGUYÊN thuộc tính (không lazy), và chỉ có nhánh đài mới truyền `bia`', () => {
  assert.match(ART, /bia \? \(\s*<BiaChom bia=\{bia\} \/>\s*\) : \(/);
  // Đúng từng thuộc tính của bản trên main. `loading="lazy"` làm bìa lofi về trễ (Chrome tải ảnh lười sau khi bố cục xong).
  assert.match(ART, /<img className=\{styles\.coverArt\} src=\{COVER_ART\[slug\]\} alt="" width=\{651\} height=\{900\} \/>/);
  const maART = ART.replace(/^\s*\/\/.*$/gm, ''); // chú thích dòng có nhắc `loading="lazy"` để giải thích vì sao KHÔNG dùng
  assert.doesNotMatch(maART, /loading\s*=|fetchPriority|decoding\s*=/, 'ảnh bìa lofi không được thêm thuộc tính tải');
  assert.equal([...maART.matchAll(/<img\b/g)].length, 1, 'chỉ một <img> bìa');
  assert.match(ART, /\{slug !== 'soon' && !bia && \(\s*<span className=\{styles\.coverIcon\} data-bia-hieu="">/);
  // Máy chủ và lượt vẽ đầu của trình duyệt phải là lofi: nếu không HTML tĩnh sẽ khác người xem lofi.
  assert.match(TU, /useSyncExternalStore\(dangKyGiaoDien, docDotTv, \(\) => false\)/);
  assert.equal([...TU.matchAll(/bia=\{biaCua\(/g)].length, 2, 'cuốn trên kệ và cuốn bay ra giữa màn');
  assert.match(TU, /function biaCua\([^)]*\) \{\s*if \(!dai\) return undefined;/);
  // Nhánh đài của BookSlot nằm trước markup lofi và trả về sớm; markup lofi không bị đụng vào
  const lofi = TU.slice(TU.indexOf('  return (\n    <li\n      className={lopLi}'));
  assert.ok(lofi.length > 200, 'không tìm thấy markup lofi của BookSlot');
  assert.doesNotMatch(lofi.slice(0, lofi.indexOf('</li>')), /data-hang-nut|nutChinh|dongSo|bia=/, 'nhánh lofi lẫn thứ của đài');
  // Trong CSS của đài: ảnh lofi ẩn bằng `visibility: hidden` như trên main (vẫn giữ chỗ trong bố cục, vẫn được tải)
  assert.match(than(`${CONG} [data-bia] > img`), /visibility: hidden;/);
  assert.doesNotMatch(boChuThich(CSS_TEP), /\/bookshelf\/cover-/, 'theme không được trỏ lại ảnh bìa lofi');
});

test('bốn bìa tĩnh đã thay bằng SVG sinh ra: không còn tệp, không còn luật nền; bìa "sắp ra mắt" còn nguyên', () => {
  for (const t of ['python', 'sql', 'database-advanced', 'machine-learning']) {
    assert.ok(!existsSync(`${GOC}public/dai-thien-van/bia/${t}.svg`), `${t}.svg đã thành tài nguyên chết`);
    assert.ok(!CSS_TEP.includes(`/dai-thien-van/bia/${t}.svg`), `CSS còn trỏ ${t}.svg`);
  }
  assert.ok(existsSync(`${GOC}public/dai-thien-van/bia/sap-ra-mat.svg`));
  assert.match(than(`${CONG} [data-bia="soon"]`), /url\('\/dai-thien-van\/bia\/sap-ra-mat\.svg'\)/);
  // trước khi SVG vào trang, bìa là màu da của khoá — và hết `:has(> [data-bia-chom])` thì lớp nền này phải rút đi
  const nen = than(`${CONG} [data-bia]:not([data-bia="soon"]):not(:has(> [data-bia-chom]))`);
  assert.match(nen, /linear-gradient\(160deg, var\(--bs-cover\), var\(--bs-cover-deep\)\)/);
  assert.match(BIA, /data-bia-chom=""/);
});

test('nhánh đài của BookSlot: hai nút nằm NGOÀI liên kết cuốn sách, dòng số và thanh chỉ in số thật, có lối vào vũ trụ', () => {
  const dai = TU.slice(TU.indexOf('  if (dai) {'), TU.indexOf('  return (\n    <li\n      className={lopLi}'));
  assert.ok(dai.length > 400, 'không tìm thấy nhánh đài');
  const mo = dai.indexOf('<Link');
  const dong = dai.indexOf('</Link>');
  assert.ok(mo >= 0 && dong > mo);
  assert.equal(dai.slice(mo + 5, dong).includes('<Link'), false, 'liên kết lồng liên kết');
  assert.match(dai.slice(dong), /<span data-hang-nut="">[\s\S]*nut\.href[\s\S]*Xem khoá/);
  assert.match(dai, /\{xong !== null && \(\s*<span className=\{styles\.bookProgress\}>/, 'thanh tiến độ chỉ vẽ khi đã biết số bài xong');
  assert.match(dai, /dongSo\(course\.stageCount, course\.lessonCount, xong\)/);
  assert.match(dai, /nhanBia\(course\.slug, course\.stageCount\)/);
  // lối vào vũ trụ chỉ in cho người xem đài, và đường ấy có thật trên main
  assert.match(TU, /\{dai && \(\s*\/\/[^\n]*\n\s*<Link href=\{GOC_VU_TRU\}[^>]*data-vu-tru-lien-ket=""/);
  assert.ok(existsSync(`${GOC}src/app/dai-thien-van/vu-tru/[[...duong]]/page.tsx`));
  // Nhãn KHÔNG nói "3D": máy yếu và điện thoại chỉ thấy bản đồ phẳng của vũ trụ
  assert.match(TU, /data-vu-tru-lien-ket="">\s*Xem cả bốn trong vũ trụ\s*<\/Link>/);
  assert.doesNotMatch(TU, /Xem cả bốn trong vũ trụ 3D/);
  // đích bấm ≥ 44px: lớp nút của lofi đã khai min-height 44px
  const nut = moiRule(doc('src/components/bookshelf/bookshelf.module.css')).find((r) => r.sels.includes('.bookCta'));
  assert.match(nut?.than ?? '', /min-height:\s*44px/);
  for (const sel of ['[data-hang-nut]', '[data-vu-tru-lien-ket]', '[data-course]:has(> [data-hang-nut])']) {
    assert.ok(RULE.some((r) => r.sels.some((s) => s.startsWith(`${CONG} `) && s.endsWith(sel))), `thiếu luật ${sel} sau cổng`);
  }
});
