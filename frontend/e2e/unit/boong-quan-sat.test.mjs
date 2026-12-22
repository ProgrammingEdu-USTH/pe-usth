/**
 * BOONG QUAN SÁT (`/dai-thien-van`, #60) — các lời hứa đo được không cần trình duyệt: số vật trong cảnh là số chặng thật,
 * không chặng nào bị che, nhãn không đè nhau ở các khổ hay gặp, ảnh cho điện thoại còn khớp địa lý, và đường chữ đủ dùng
 * khi không có cảnh. Hình vẽ thì xem bằng `scripts/dai-thien-van/chup-boong.mjs`.
 */
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';

import {
  GIOI_HAN,
  HUONG_DAU,
  MOC,
  chieu,
  giuaHai,
  heTruc,
  hinhMoc,
  mayBoong,
  mayMoc,
  muot,
  thoiGianBoong,
} from '../../src/lib/dai-thien-van/boong/dia-ly.ts';
import { ANH_GAN, ANH_TOAN_CANH, TI_LE_GAN, TI_LE_TOAN_CANH, choChangGan, choKhoaToanCanh } from '../../src/lib/dai-thien-van/boong/toan-canh.ts';
import { dauBoong } from '../../../scripts/dai-thien-van/boong-anh.mjs';
import { soBaiThat } from '../../../scripts/dai-thien-van/may-chu-ts.mjs';
import { boChuThich, moiRule } from './_css-rule.mjs';

const GOC = new URL('../../', import.meta.url);
const doc = (p) => readFileSync(new URL(p, GOC), 'utf8').replace(/\r\n/g, '\n');
const TSX = doc('src/components/dai-thien-van/BoongQuanSat.tsx');
const CSS = boChuThich(doc('src/components/dai-thien-van/boong-quan-sat.module.css'));
const CANH = doc('src/lib/dai-thien-van/boong/canh.ts');

const SO = soBaiThat();
const BAI = MOC.map((m) => SO[m.ma]);
const HINH = MOC.map((m, k) => hinhMoc(m.ma, BAI[k]));
const TRUC = MOC.map(heTruc);
const COT = Number(/const COT = (\d+);/.exec(TSX)[1]);
const xa = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test('mỗi chặng thật là đúng một vật bấm được, theo đúng thứ tự; bốn mốc cùng thứ tự với Tủ sách', () => {
  assert.deepEqual(BAI.map((b) => b.length), [11, 13, 12, 6]);
  HINH.forEach((h, k) => {
    const chang = h.vat.filter((v) => v.chang !== undefined).map((v) => v.chang);
    assert.deepEqual(chang, BAI[k].map((_, i) => i), MOC[k].ma);
  });
  const he = doc('src/lib/dai-thien-van/dung-he.ts');
  assert.match(he, /BOOKSHELF_COURSES\.map/, 'danh sách khoá phải đọc từ Tủ sách');
  const tinh = doc('src/lib/static-courses.ts');
  const slug = (id) => new RegExp(`${id}: \\{[^}]*?slug: '([\\w-]+)'`).exec(tinh)?.[1];
  const ke = [...doc('src/components/bookshelf/bookshelf-catalog.ts').matchAll(/^\s*(?:slug: '([\w-]+)',|\.\.\.buildStaticBook\('(\w+)'\))/gm)];
  assert.deepEqual(ke.map((m) => m[1] ?? slug(m[2])), MOC.map((m) => m.ma), 'cảnh và sổ sẽ chỉ hai khoá khác nhau');
});

/** Vật `v` có bị một khối đặc khác của cùng mốc che khi nhìn từ `may` không. */
function biChe(k, v, may) {
  const p = TRUC[k].doi(v.p);
  const d = p.map((x, i) => x - may.o[i]);
  const L = Math.hypot(...d);
  return HINH[k].vat.some((w) => {
    if (w === v || w.kieu === 2) return false;
    const c = TRUC[k].doi(w.p).map((x, i) => x - may.o[i]);
    const t = c.reduce((s, x, i) => s + (x * d[i]) / L, 0);
    const gan = Math.sqrt(Math.max(0, c.reduce((s, x) => s + x * x, 0) - t * t));
    return t > 0 && t < L - v.r && gan < w.r;
  });
}

test('nhìn từ boong lẫn lúc ghé gần, không chặng nào nấp sau hành tinh của chính nó', () => {
  for (const [k, h] of HINH.entries()) {
    for (const [ten, may] of [['boong', mayBoong(0, 7, 1.2)], ['ghé gần', mayMoc(MOC[k], h, 0, 0, TI_LE_GAN)]]) {
      const che = h.vat.filter((v) => v.chang !== undefined && biChe(k, v, may)).map((v) => v.chang + 1);
      assert.deepEqual(che, [], `${MOC[k].ma}, ${ten}: chặng bị che`);
    }
  }
});

test('khổ máy tính hay gặp: bốn mốc nằm trọn phần khung không bị cột chữ che, nhãn không đè nhau', () => {
  for (const [rong, cao] of [[1100, 600], [1280, 720], [1366, 768], [1440, 900], [1920, 1080], [2560, 1080]]) {
    const lech = [-COT / rong, 0];
    const may = mayBoong(HUONG_DAU.ngang, HUONG_DAU.doc, (rong - COT) / cao);
    const nhan = HINH.map((h, k) => {
      const tam = chieu(TRUC[k].tam, may, rong, cao, lech);
      const nua = h.nua[0] * tam.tiLe;
      assert.ok(tam.x - nua > -8 && tam.x + nua < rong - COT + 28, `${rong}×${cao}: ${MOC[k].ma} tràn ngang (${Math.round(tam.x - nua)}..${Math.round(tam.x + nua)})`);
      const chan = chieu(TRUC[k].doi([0, -h.nua[1] - 0.15, 0]), may, rong, cao, lech);
      return { ma: MOC[k].ma, x: chan.x, y: chan.y };
    });
    for (const a of nhan) {
      assert.ok(a.y > 64 && a.y + 58 < cao * 0.9, `${rong}×${cao}: nhãn ${a.ma} ra ngoài`);
      for (const b of nhan) if (a !== b) assert.ok(Math.abs(a.x - b.x) > 170 || Math.abs(a.y - b.y) > 58, `${rong}×${cao}: nhãn ${a.ma} đè ${b.ma}`);
    }
  }
});

test('ghé gần trên điện thoại (ảnh 390 × 312): số chặng nào cũng trong ảnh và cách nhau đủ để đọc', () => {
  const so = Number(/\.so \{ width: (\d+)px;/.exec(CSS.slice(CSS.indexOf('@media (max-width: 1099px)')))[1]);
  MOC.forEach((m, k) => {
    const cho = BAI[k].map((_, i) => {
      const p = choChangGan(k, i, BAI[k]);
      return { x: p.x * 390, y: p.y * 312 + (p.giua ? 0 : so / 2) };
    });
    cho.forEach((a, i) => {
      assert.ok(a.x > 12 && a.x < 378 && a.y > 12 && a.y < 300, `${m.ma}: chặng ${i + 1} ra ngoài ảnh`);
      cho.forEach((b, j) => assert.ok(j <= i || xa(a, b) >= so, `${m.ma}: số ${i + 1} đè số ${j + 1} (${xa(a, b).toFixed(1)}px)`));
    });
  });
});

/** Cỡ ảnh WebP có mất dữ liệu (khối VP8). */
function coWebp(tep) {
  const b = readFileSync(tep);
  assert.equal(b.toString('latin1', 8, 15), 'WEBPVP8', String(tep));
  if (b.toString('latin1', 12, 16) === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

test('ảnh cho điện thoại và máy yếu: còn khớp địa lý, đúng tỉ lệ, toàn cảnh ≤ 160 KB và mỗi ảnh gần ≤ 80 KB', () => {
  const ghi = JSON.parse(readFileSync(new URL('../../../scripts/dai-thien-van/boong-anh.json', import.meta.url), 'utf8'));
  assert.equal(ghi.dau, dauBoong(), 'ảnh cũ so với địa lý — chạy: node scripts/dai-thien-van/chup-boong.mjs');
  for (const [duong, tiLe, tran] of [[ANH_TOAN_CANH, TI_LE_TOAN_CANH, 160], ...MOC.map((m) => [ANH_GAN[m.ma], TI_LE_GAN, 80])]) {
    const tep = new URL(`public${duong}`, GOC);
    const [r, c] = coWebp(tep);
    assert.ok(Math.abs(r / c - tiLe) < 0.01, `${duong}: ${r}×${c}, cần tỉ lệ ${tiLe.toFixed(3)}`);
    assert.ok(statSync(tep).size <= tran * 1024, `${duong}: ${statSync(tep).size} byte`);
  }
  for (const k of MOC.keys()) {
    const p = choKhoaToanCanh(k);
    assert.ok(p.x > 0.1 && p.x < 0.9 && p.y > 0.1 && p.y < 0.9, `${MOC[k].ma}: nhãn ra ngoài ảnh toàn cảnh`);
  }
});

test('chuyến bay ngắn và liền mạch: hai đầu trùng khít, giữa đường không nhảy; nhìn quanh có giới hạn', () => {
  assert.deepEqual([thoiGianBoong(false), thoiGianBoong(true)], [1500, 900]);
  const a = mayBoong(0, 7, 1.2);
  const b = mayMoc(MOC[1], HINH[1], 0, 0, 1.2);
  assert.deepEqual(giuaHai(a, b, muot(0)).o, a.o);
  giuaHai(a, b, muot(1)).o.forEach((x, i) => assert.ok(Math.abs(x - b.o[i]) < 1e-9));
  assert.deepEqual(mayBoong(400, 90, 1.2), mayBoong(GIOI_HAN.ngang, GIOI_HAN.len, 1.2));
  assert.deepEqual(mayBoong(-400, -90, 1.2), mayBoong(-GIOI_HAN.ngang, GIOI_HAN.xuong, 1.2));
});

test('đường chính là chữ: sổ đứng trước cảnh, có đủ khoá, chặng, bài; mọi thứ trong tranh chỉ là đường phụ', () => {
  const so = TSX.indexOf('aria-label="Sổ quan trắc"');
  const canh = TSX.indexOf('<div className={css.canh}>');
  assert.ok(so > 0 && canh > so, 'cảnh đứng trước sổ: thứ tự Tab đi qua tranh trước chữ');
  assert.match(TSX, /<div className=\{css\.tranh\} aria-hidden="true">/);
  // Tranh bị giấu khỏi trình đọc màn hình thì đích bấm trong nó không được nhận tiêu điểm.
  const nhan = TSX.slice(TSX.indexOf('const nhanKhoa ='), TSX.indexOf('const soChang ='));
  const tranh = TSX.slice(TSX.indexOf('<div className={css.tranh}'), TSX.indexOf('<div className={css.lai}'));
  for (const [ten, doan] of [['nhãn khoá', nhan], ['trong tranh', tranh]]) {
    const dich = [...doan.matchAll(/<(?:Link|button|a)\b/g)].length;
    assert.equal(dich, 1, ten);
    assert.equal(doan.split('tabIndex={-1}').length - 1, dich, `${ten}: đích bấm nhận tiêu điểm mà trình đọc không thấy`);
  }
  // Sổ: bốn khoá, từng chặng gập mở, bài là liên kết thật.
  assert.match(TSX, /<Link className=\{css\.hang\} data-khoa=\{h\.slug\} href=\{`\?khoa=\$\{h\.slug\}`\}/);
  assert.match(TSX, /aria-expanded=\{mo\}/);
  assert.match(TSX, /<Link href=\{s\.href\} data-xong=/);
  assert.match(TSX, /href=\{ke \? ke\.href : '\/bookshelf'\}/);
  assert.match(TSX, /<main\s+className=\{css\.boong\}\s+data-tv-surface="2"/);
});

test('tiến độ thật hoặc trống: bốn lượt hook của Tủ sách, không tự gọi API', () => {
  assert.equal([...TSX.matchAll(/useBookshelfProgress\(khai\[\d\]\)/g)].length, MOC.length);
  assert.match(TSX, /t\.source === 'api' \? new Set\(t\.completedNos\) : null/);
  assert.ok(!/apiFetch|fetch\(/.test(TSX), 'tiến độ chỉ đi qua hook dùng chung (hook đã chặn khi chưa có phiên)');
});

test('cảnh sống chỉ tải sau khi máy và màn đạt (D7), và dừng khi trang ẩn hoặc người học tạm dừng', () => {
  const tai = TSX.indexOf("import('@/lib/dai-thien-van/boong/canh')");
  for (const chan of ['if (!rong.matches || bo) {', "if (bac === 'anh') {"]) {
    const i = TSX.indexOf(chan);
    assert.ok(i > 0 && i < tai, `thiếu phép chặn trước khi tải: ${chan}`);
  }
  assert.match(TSX, /const MAN_RONG = '\(min-width: 1100px\) and \(min-height: 560px\)';/);
  assert.match(CSS, /@media \(max-width: 1099px\), \(max-height: 559px\)/, 'hai ngưỡng CSS và JS phải là phần bù của nhau');
  assert.doesNotMatch(TSX, /^import (?!type )[^;]*boong\/(?:canh|ve|shader-boong)'/m, 'import tĩnh kéo bộ vẽ vào điện thoại');
  assert.match(CANH, /if \(!song \|\| document\.hidden\) return;/);
  assert.match(CANH, /if \(!dungYen \|\| bay \|\| !san \|\| lechCon > 0\.005\) danh\(\);/, 'tạm dừng mà không có gì đổi thì không vẽ');
  assert.match(CANH, /if \(!dungYen && !bay && dt > 0 && nhipVe\.deu\(\)\) doNhip\(dt\);/, 'không đo nhịp lúc bay hay đứng yên');
  // Đổi từ ảnh sang cảnh sống chỉ khi khung đầu đã vẽ xong trên card: sớm hơn thì nhãn nằm lệch trên ảnh cũ.
  const lap = CANH.slice(CANH.indexOf('const lap = '), CANH.indexOf('const danh = '));
  const thuTu = ['if (nhipVe.ban(now)) {', 'if (daVeLanDau && !san) {', 'op.onSan();', 've.buoc()', 've.ve(', 'nhipVe.daVe(now);', 'daVeLanDau = true;'].map((m) => lap.indexOf(m));
  assert.deepEqual(thuTu, [...thuTu].sort((a, b) => a - b), 'sai thứ tự chờ card → báo sẵn sàng → vẽ');
  assert.ok(!thuTu.includes(-1));
});

test('CSS: chỉ chạm chính trang này, đích bấm ≥ 44px, không hoạt ảnh vô hạn, giảm chuyển động thì tắt chuyển tiếp', () => {
  const tat = moiRule(CSS);
  const sels = tat.flatMap((r) => r.sels);
  assert.ok(sels.length > 60, `chỉ bóc được ${sels.length} selector: bộ bóc hỏng thì ca này xanh vì rỗng`);
  assert.deepEqual(sels.filter((s) => !/^\.[A-Za-z_]/.test(s) || s.includes(':global')), []);
  for (const sel of ['.nutDau', '.hang', '.moBai', '.taoTk', '.ve', '.o', '.bai a']) {
    const r = tat.find((x) => x.media === null && x.sels.includes(sel) && /min-height/.test(x.than));
    assert.match(r?.than ?? '', /min-height\s*:\s*(?:4[4-9]|5\d)px/, `${sel}: sàn 44px`);
  }
  assert.doesNotMatch(CSS, /\binfinite\b|@keyframes/);
  // Cảnh sống đang bay mà có transition chạy cùng thì card tích hợp không kịp ghép hình: mỗi chuyến khựng 270 ms (đo trên UHD 630).
  assert.match(CSS, /\.boong\[data-canh='co'\] \.tien \{ transition: none; transform: [^}]*var\(--rut, 0\)/);
  assert.match(TSX, /setProperty\('--rut', quay\.rut\.toFixed\(3\)\)/);
  assert.match(CSS, /@media \(prefers-reduced-motion: reduce\) \{\s*\.cuon, \.khungSong canvas, \.tien, \.nhan::before, \.lopNhan \{ transition: none; \}/);
});
