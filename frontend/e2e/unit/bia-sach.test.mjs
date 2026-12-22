/**
 * QUYỂN SÁCH VẼ LẠI (22/12/2026): tranh bìa và cách chia trang.
 *
 * Tranh bìa là một phép đếm: số mảnh bằng số chặng, mảnh nào xong thì dát vàng. Sai số mảnh là bìa nói sai tiến độ mà
 * nhìn không ra. Bìa là ảnh vẽ sẵn còn chỗ đứng của sách là CSS: hai bên đọc chung scene-layout.json, và các ca dưới đây
 * canh chỗ nối. Chia trang cũng vậy: rơi một bài giữa hai cặp trang thì người học không bao giờ biết bài đó có thật.
 *
 * Chạy: cd frontend && npm run test:unit
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { COVERED_MS, MELT, PULL_MS, moveBox } from '../../src/components/bookshelf/book-motion.ts';
import { buildSpreads, findSpread, pageSize } from '../../src/components/bookshelf/book-pages.ts';
import { FRAME, PRINTED_STAGES, coverArt } from '../../src/components/bookshelf/cover-art.ts';
import { splitLessonTitle } from '../../src/lib/goc-hoc.ts';
import { moiRule } from './_css-rule.mjs';

const GOC = fileURLToPath(new URL('../../', import.meta.url));
const doc = (p) => readFileSync(`${GOC}${p}`, 'utf8').replace(/\r\n/g, '\n');
const json = (p) => JSON.parse(doc(p));
/** KB cho cả màn kệ: cảnh nền và bốn cuốn sách. */
const TRAN_DIEN_THOAI = 280;
const TRAN_MAY_TINH = 420;

/** Bốn khoá THẬT, đúng hai nguồn mà bookshelf-catalog.ts đọc: danh sách chặng, mỗi chặng là danh sách bài. */
const KHOA = (() => {
  const python = json('src/lib/curricula.json').CURRICULA.python_advanced.modules;
  const tinh = json('src/lib/doc-courses.json');
  let no = 0;
  const bai = (title) => ({ no: (no += 1), title });
  return Object.fromEntries(
    [
      ['python', python.map((m) => m.lessons.map((l) => splitLessonTitle(l).title))],
      ['sql', tinh.database.modules.map((m) => m.lessons.map((l) => l.title))],
      ['database-advanced', tinh.database_advanced.modules.map((m) => m.lessons.map((l) => l.title))],
      ['machine-learning', tinh.machine_learning.modules.map((m) => m.lessons.map((l) => l.title))],
    ].map(([slug, chang]) => {
      no = 0;
      return [slug, chang.map((ds) => ({ lessons: ds.map(bai) }))];
    }),
  );
})();

test('tranh bìa: số mảnh luôn bằng số chặng, mảnh nào cũng có nét, và mọi nét nằm trong viền nhũ', () => {
  for (const slug of Object.keys(KHOA)) {
    // Từ 1 tới 14 chặng: trang trong vẽ tranh theo số chặng thật, giáo trình đổi thì không ai phải vẽ lại.
    for (let n = 1; n <= 14; n += 1) {
      const { pieces } = coverArt(slug, n);
      assert.equal(pieces.length, n, `${slug} ${n} chặng`);
      pieces.forEach((net, i) => assert.ok(net.length > 0, `${slug} ${n} chặng: mảnh ${i + 1} trống`));
      for (const { d, w = 0 } of pieces.flat()) {
        // Chỉ M, L, C mang toạ độ tuyệt đối; cung `a` là chấm tròn nhỏ quanh điểm M của nó.
        const diem = [...d.matchAll(/[MLC]([^MLCaz]+)/g)].flatMap((m) => [...m[1].matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)]);
        assert.ok(diem.length > 0, `${slug}: không bóc được toạ độ của ${d.slice(0, 40)}`);
        for (const [, x, y] of diem) {
          const trong = +x - w / 2 >= FRAME.left && +x + w / 2 <= FRAME.right && +y - w / 2 >= FRAME.top && +y + w / 2 <= FRAME.bottom;
          assert.ok(trong, `${slug} ${n} chặng: (${x}, ${y}) dày ${w} ra ngoài viền`);
        }
      }
    }
  }
});

test('ảnh bìa in đúng số chặng hiện có: giáo trình thêm chặng thì phải vẽ lại bìa', () => {
  // Lớp dát vàng tắt khi hai số lệch nhau (khoanh sai mảnh còn tệ hơn không khoanh), nên lệch là tiến độ biến mất khỏi bìa.
  assert.deepEqual(PRINTED_STAGES, Object.fromEntries(Object.entries(KHOA).map(([slug, chang]) => [slug, chang.length])));
});

// ── ảnh vẽ sẵn ──────────────────────────────────────────────────────────────
/** Bề rộng và bề cao đọc từ đầu tệp WebP. */
const khoAnh = (ten) => {
  const b = readFileSync(`${GOC}public/tu-sach/${ten}`);
  const kieu = b.toString('latin1', 12, 16);
  if (kieu === 'VP8X') return { w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1, byte: b.length };
  assert.equal(kieu, 'VP8 ', `${ten}: kiểu WebP lạ`);
  return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff, byte: b.length };
};
const LAYOUT = json('src/components/bookshelf/scene-layout.json');

test('ảnh của Tủ sách: đủ tệp, đúng tỉ lệ khung mà CSS đặt chữ và sách theo, và nhẹ', () => {
  const slugs = Object.keys(KHOA);
  // Mỗi cảnh: hai khổ, hai mùa, hai lớp; khổ ngang thêm cỡ 1600.
  const canh = ['ke', 'bia'].flatMap((ten) =>
    ['mt', 'dt'].flatMap((kho) =>
      ['', '-noel'].flatMap((mua) =>
        ['xa', 'gan'].flatMap((lop) =>
          (kho === 'mt' ? ['', '-1600'] : ['']).map((co) => [`${ten}-${kho}${mua}-${lop}${co}.webp`, LAYOUT[ten][kho]]),
        ),
      ),
    ),
  );
  const sach = slugs.flatMap((s) => [`sach-${s}.webp`, `sach-${s}-640.webp`, `sach-${s}-420.webp`]);
  const can = [...canh.map(([ten]) => ten), ...sach, ...slugs.flatMap((s) => [`mo-${s}.webp`, `mu-${s}.webp`]), 'ban.webp', 'ban-900.webp', 'bong.webp'].sort();
  assert.deepEqual(readdirSync(`${GOC}public/tu-sach`).sort(), can, 'thừa tệp là tải lên cho không ai xem, thiếu là ảnh vỡ');
  // Tên tệp mà trang gọi: gõ sai một chữ là ô sách trống, và không ca nào khác thấy.
  const O = { name: ['ke', 'bia'], shape: ['mt', 'dt'], christmas: ['', '-noel'], layer: ['xa', 'gan'], size: ['', '-1600'], slug: slugs, 'course.slug': slugs, courseSlug: slugs };
  const bung = (mau) => {
    const m = /\$\{([^}]+)\}/.exec(mau);
    if (!m) return [mau];
    const gia = O[m[1]] ?? O[m[1].split(' ')[0]];
    assert.ok(gia, `ô ${m[0]} trong tên ảnh chưa biết nhận giá trị nào`);
    return gia.flatMap((g) => bung(mau.replace(m[0], g)));
  };
  const goi = readdirSync(`${GOC}src/components/bookshelf`)
    .filter((f) => f.endsWith('.tsx'))
    .flatMap((f) => [...doc(`src/components/bookshelf/${f}`).matchAll(/\/tu-sach\/((?:\$\{[^}]+\}|[^\s`"')$])+\.webp)/g)].flatMap((m) => bung(m[1])))
    .filter((ten) => !/-dt.*-1600/.test(ten));
  assert.deepEqual([...new Set(goi)].sort(), can, 'tệp trang gọi và tệp có trong public/ phải là một danh sách');
  assert.doesNotMatch(doc('src/components/bookshelf/SceneImage.tsx'), /'dt', layer, christmas, /, 'khổ dọc không có cỡ 1600');
  for (const [ten, { rong, cao }] of canh) {
    const { w, h } = khoAnh(ten);
    assert.ok(Math.abs(w / h - rong / cao) < 0.004, `${ten} ${w}×${h}: lệch khung ${rong}×${cao} thì sách đứng ngoài kệ`);
  }
  for (const ten of sach) {
    const { w, h } = khoAnh(ten);
    assert.ok(Math.abs(w / h - 750 / 1000) < 0.004, `${ten} ${w}×${h}: .photo và lớp dát vàng chờ khung 750×1000`);
  }
  for (const s of slugs) assert.equal(khoAnh(`mu-${s}.webp`).w / khoAnh(`mu-${s}.webp`).h, 750 / 170, `mu-${s}: .cap chờ dải 750×170`);
  // Trần cho cả màn kệ mùa Giáng Sinh (bản nặng nhất), vì đó là thứ người học trả bằng dung lượng: chỉ được hạ. Tính theo tệp
  // mà điện thoại mật độ 3 và laptop mật độ 2 tự chọn từ `srcSet`; màn thưa hơn tải nhẹ hơn.
  const nang = (ds) => ds.reduce((t, ten) => t + khoAnh(ten).byte, 0) / 1024;
  const chung = ['bong.webp', ...slugs.map((s) => `mu-${s}.webp`)];
  const dienThoai = nang(['ke-dt-noel-xa.webp', 'ke-dt-noel-gan.webp', 'sach-python-640.webp', ...slugs.slice(1).map((s) => `sach-${s}-420.webp`), ...chung]);
  const mayTinh = nang(['ke-mt-noel-xa.webp', 'ke-mt-noel-gan.webp', ...slugs.map((s) => `sach-${s}-640.webp`), ...chung]);
  assert.ok(dienThoai <= TRAN_DIEN_THOAI, `kệ trên điện thoại nặng ${Math.round(dienThoai)} KB`);
  assert.ok(mayTinh <= TRAN_MAY_TINH, `kệ trên máy tính nặng ${Math.round(mayTinh)} KB`);
  assert.match(doc('next.config.ts'), /"\/tu-sach\/:name\.webp"/, 'thiếu Cache-Control: mỗi lần vào Tủ sách hỏi lại từng ảnh');
  // Ảnh tải sẵn cho cú bấm (khoảng 340 KB trên điện thoại) không được trừ vào dung lượng của người đang tiết kiệm.
  assert.match(doc('src/components/bookshelf/BookCoverArt.tsx'), /if \(!mangYeu\(\)\) slugs\.forEach/);
  assert.match(doc('src/components/bookshelf/BookStage.tsx'), /if \(mangYeu\(\)\) return;\s*const t = window\.setTimeout\(\(\) => setSceneWanted\(true\)/);
});

// ── chuyển động ─────────────────────────────────────────────────────────────
test('tối đa 2.5D: không phối cảnh ở bất cứ đâu của Tủ sách', () => {
  // Chủ dự án đã bác bản có phối cảnh ("3D quá", 22/12/2026). `rotateY` thì được: không có phối cảnh, nó chỉ là co hẹp phẳng.
  const tep = readdirSync(`${GOC}src/components/bookshelf`).filter((f) => /\.(css|tsx?)$/.test(f));
  assert.ok(tep.length >= 25);
  for (const f of tep) {
    const ma = doc(`src/components/bookshelf/${f}`).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(ma, /perspective|rotateX|translateZ|translate3d|rotate3d|matrix3d/, f);
  }
});

test('rút và cất sách: không lúc nào hở nền, và trang đổi khi cảnh mới đã phủ kín', () => {
  const tan = ([a, b], t) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  for (const [chieu, m] of Object.entries(MELT)) {
    const veKe = chieu === 'return';
    for (let t = 0; t <= 1; t += 0.01) {
      const moi = tan(m.near, t);
      const cu = tan(m.old, t);
      // Ván kệ cũ và ván kệ mới trùng nhau: hai lớp cùng nhạt thì mép ván mờ đi giữa đường rồi đậm lại.
      const kin = 1 - (veKe ? moi * (1 - cu) : (1 - moi) * cu);
      assert.ok(kin >= 0.9, `${chieu} ở ${Math.round(t * 100)}%: ván kệ chỉ còn đậm ${kin.toFixed(2)}`);
    }
  }
  assert.ok(COVERED_MS >= PULL_MS * MELT.pull.far[1] - 1, 'đổi trang lúc cảnh mới còn trong thì người học thấy trang cũ biến mất');
  assert.ok(COVERED_MS < PULL_MS - 200, 'đổi trang quá muộn thì cuốn sách đáp xuống mà chữ chưa có');
  const [o, dich] = [{ left: 100, top: 50, width: 362, height: 500 }, { left: 300, top: 20, width: 181, height: 250 }];
  // Gốc ở góc trái dưới: 300 - 100, và (20 + 250) - (50 + 500).
  assert.equal(moveBox(o, dich), 'translate(200.00px, -280.00px) scale(0.50000)');
});

test('chỗ đứng của sách: trong cảnh, trên kệ, không cuốn nào đè cuốn nào', () => {
  for (const [kho, k] of Object.entries(LAYOUT.ke)) {
    assert.deepEqual(Object.keys(k.sach).sort(), Object.keys(KHOA).sort(), `cảnh ${kho} thiếu khoá`);
    const tang = Map.groupBy(Object.values(k.sach), (s) => s.tang ?? 0);
    for (const ds of tang.values()) {
      ds.sort((a, b) => a.x - b.x);
      ds.forEach((s, i) => {
        // Ruột giấy và bìa sau thò ra bên phải mặt bìa 79 đơn vị trên khung 651.
        const phai = s.x + (s.w * (651 + 79)) / 651;
        const tuong = ds[i + 1]?.x ?? (k.le ? k.rong - 2 * k.le : k.rong);
        assert.ok(phai <= tuong, `cảnh ${kho}: cuốn ở x=${s.x} chạm vật kế bên (${Math.round(phai)} > ${tuong})`);
      });
    }
  }
});

/** Đủ cho các điều kiện của Tủ sách: `min/max-width`, `max-height` và `orientation`, dấu phẩy là "hoặc". */
const khopMan = (dieuKien, w, h) =>
  dieuKien.split(',').some((ve) =>
    [...ve.matchAll(/\(([^)]+)\)/g)].every(([, x]) => {
      const [ten, gia] = x.split(':').map((t) => t.trim());
      if (ten === 'min-width') return w >= parseFloat(gia);
      if (ten === 'max-width') return w <= parseFloat(gia);
      if (ten === 'max-height') return h <= parseFloat(gia);
      if (ten === 'orientation') return gia === (w > h ? 'landscape' : 'portrait');
      throw new Error(`điều kiện lạ: ${x}`);
    }),
  );
const MAN = [[320, 640], [390, 844], [667, 375], [800, 360], [844, 390], [932, 430], [820, 1180], [1023, 700], [1024, 1366], [1024, 768], [1366, 650], [1536, 674], [1920, 950], [780, 500], [700, 650]];

test('ảnh cảnh và chỗ đứng của sách đổi khổ cùng lúc, và sách bay đáp đúng chỗ của màn bìa', () => {
  const ke = moiRule(doc('src/components/bookshelf/bookshelf.module.css'));
  const bia = moiRule(doc('src/components/bookshelf/cover-stage.module.css'));
  const bay = moiRule(doc('src/components/bookshelf/book-stage.module.css'));
  const canh = Object.fromEntries([...doc('src/components/bookshelf/SceneImage.tsx').matchAll(/^  (ke|bia): '([^']+)'/gm)].map((m) => [m[1], m[2]]));
  /** Giá trị thắng của một biến ở một khổ màn (các rule này không đè nhau về đặc hiệu, chỉ theo thứ tự). */
  const tinh = (luat, sel, bien, w, h) => {
    const khop = (media) => luat.filter((r) => r.media === media && r.sels.includes(sel)).flatMap((r) => [...r.than.matchAll(new RegExp(`${bien}: ([^;]+);`, 'g'))].map((m) => m[1]));
    const media = [...new Set(luat.map((r) => r.media))].filter((m) => m && /width/.test(m) && khopMan(m, w, h));
    return [...khop(null), ...media.flatMap(khop)].at(-1);
  };
  for (const [w, h] of MAN) {
    const o = `${w}×${h}`;
    // `--canh-w` là bề rộng cảnh mà CSS tin là đang hiện: 1600 cảnh ngang, 700 cảnh dọc.
    assert.equal(khopMan(canh.ke, w, h) ? '1600' : '700', tinh(ke, '.cabinet', '--canh-w', w, h), `kệ ở ${o}: ảnh một đằng, sách một nẻo`);
    assert.equal(khopMan(canh.bia, w, h) ? '1600' : '700', tinh(bia, '.stage', '--canh-w', w, h), `màn bìa ở ${o}: ảnh một đằng, sách một nẻo`);
    for (const bien of ['--u', '--x', '--w', '--van']) {
      const [dap, dung] = [tinh(bay, '.layer', bien, w, h), tinh(bia, '.stage', bien, w, h)];
      assert.ok(dung || bien !== '--u', `không đọc được --u của .stage ở ${o}`);
      if (dap || bien === '--u') assert.equal(dap, dung, `${o}: ${bien} của ô đáp khác màn bìa, sách sẽ nhảy lúc đổi trang`);
    }
  }
  // Cùng biến mà khác công thức thì vẫn đáp trượt. `--cao` của .stage là bề cao mặt bìa, .fly viết thẳng ra.
  const lay = (luat, sel, prop) => new RegExp(`(?:^|\\s)${prop}: ([^;]+);`).exec(luat.find((r) => r.media === null && r.sels.includes(sel)).than)[1];
  const cao = lay(bia, '.stage', '--cao').replace(/^calc\((.*)\)$/, '$1');
  for (const prop of ['top', 'left', 'width']) {
    assert.equal(lay(bay, '.fly', prop).replace(cao, 'var(--cao)'), lay(bia, '.book', prop), `${prop} của cuốn đang bay khác .book`);
  }
});

// Các khổ màn thật, từ laptop thấp nhất còn mở hai trang tới màn hình rời.
const KHO = [[1024, 600], [1024, 768], [1280, 633], [1366, 650], [1440, 900], [1920, 1080], [2560, 1440]];

test('chia trang: khoá nào, khổ nào cũng đủ mọi bài, đúng thứ tự, không bài nào lặp', () => {
  for (const [slug, chang] of Object.entries(KHOA)) {
    const goc = chang.flatMap((c) => c.lessons.map((l) => l.no));
    for (const [w, h] of KHO) {
      const trang = buildSpreads(chang, pageSize(w, h));
      assert.equal(trang[0].kind, 'intro');
      const thay = trang.slice(1).flatMap((t) => [...t.left, ...t.right].map((l) => l.no));
      assert.deepEqual(thay, goc, `${slug} ở ${w}×${h}`);
      // Trang trái của cặp mở chặng là lời giới thiệu: để bài vào đó là bài bị che.
      for (const t of trang.slice(1)) if (t.part === 0) assert.deepEqual(t.left, [], `${slug} ở ${w}×${h}`);
      // Rời một bài rồi mở lại sách thì đúng trang có bài đó.
      chang.forEach((c, i) => {
        for (const l of c.lessons) {
          const t = trang[findSpread(trang, i, l.no)];
          assert.ok([...t.left, ...t.right].some((x) => x.no === l.no), `${slug} ở ${w}×${h}: bài ${l.no}`);
        }
        const mo = trang[findSpread(trang, i)];
        assert.ok(mo.kind === 'stage' && mo.stageIdx === i && mo.part === 0, `${slug}: chặng ${i + 1} không mở ở trang đầu`);
      });
    }
  }
});

test('chia trang: số trừ đi trong pageSize khớp kích thước thật ở book.module.css', () => {
  const luat = moiRule(doc('src/components/bookshelf/book.module.css'));
  const lay = (sel, prop, media = null) => {
    const r = luat.filter((x) => (media ? x.media?.includes(media) : x.media === null) && x.sels.includes(sel));
    const m = new RegExp(`(?:^|[;{\\s])${prop}:\\s*([^;]+);`).exec(r.map((x) => x.than).join('\n'));
    assert.ok(m, `không thấy ${sel} { ${prop} }`);
    return m[1].match(/\d+/g).map(Number);
  };
  const dong = lay('.lesson', 'min-height')[0];
  assert.equal(dong, 44);
  const [tren, , duoi] = lay('.pageBody', 'inset');
  const [trenThap, , duoiThap] = lay('.pageBody', 'inset', 'max-height: 760px');
  // 112 và 92: khoảng chừa trên dưới cuốn sách (`height` của .book). 37: dòng tên chặng ở đầu trang.
  for (const [h, le, chua] of [[850, tren + duoi, 112], [894, tren + duoi, 112], [650, trenThap + duoiThap, 92], [744, trenThap + duoiThap, 92]]) {
    assert.equal(pageSize(1366, h).rows, Math.floor((h - chua - le - 37) / dong), `màn cao ${h}px`);
  }
  assert.match(doc('src/components/bookshelf/book.module.css'), /height: min\(780px, 100dvh - 112px\);/);
  assert.match(doc('src/components/bookshelf/book.module.css'), /height: calc\(100dvh - 92px\);/);
});

// ── màu ─────────────────────────────────────────────────────────────────────
const sang = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const tuongPhan = (a, b) => (Math.max(sang(a), sang(b)) + 0.05) / (Math.min(sang(a), sang(b)) + 0.05);

test('trang giấy và nút của khoá nào cũng đọc được: chữ 4,5:1, tranh in và mảnh đã xong 3:1', () => {
  const luat = moiRule(doc('public/static/css/bookshelf-tokens.css'));
  const bien = (sel) =>
    Object.fromEntries(
      luat
        .filter((r) => r.media === null && r.sels.includes(sel))
        .flatMap((r) => [...r.than.matchAll(/(--bs-[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()])),
    );
  for (const slug of Object.keys(KHOA)) {
    const t = { ...bien(':root'), ...bien(`[data-course="${slug}"]`) };
    for (const [chu, nen, san] of [
      ['--bs-primary-text', '--bs-paper', 4.5], ['--bs-paper-ink', '--bs-paper', 4.5], ['--bs-paper-mute', '--bs-paper', 4.5],
      ['--bs-cta-ink', '--bs-cta-bg', 4.5], ['--bs-cta-alt-ink', '--bs-cta-alt-bg', 4.5], ['--bs-ink', '--bs-canh', 4.5],
      ['--bs-foil-deep', '--bs-paper', 3],
    ]) {
      const r = tuongPhan(t[chu], t[nen]);
      assert.ok(r >= san, `${slug}: ${chu} trên ${nen} = ${r.toFixed(2)}, cần ${san}`);
    }
  }
});

test('mọi biến --bs-* mà sách dùng đều có khai: gõ sai tên thì màu rơi về mặc định mà không ai báo', () => {
  const co = new Set([...doc('public/static/css/bookshelf-tokens.css').matchAll(/(--bs-[\w-]+)\s*:/g)].map((m) => m[1]));
  const TEP = ['BookCoverStage.tsx', 'CoverDrawing.tsx', 'BookSpreads.tsx', 'BookScroll.tsx', 'LessonRow.tsx', 'book.module.css', 'cover.module.css', 'cover-stage.module.css', 'shell.module.css', 'bookshelf.module.css', 'BookCoverArt.tsx', 'BookshelfCabinet.tsx', 'scene.module.css', 'BookStage.tsx', 'book-stage.module.css', 'BookLid.tsx', 'book-lid.module.css'];
  const dung = TEP.flatMap((t) => [...doc(`src/components/bookshelf/${t}`).matchAll(/var\((--bs-[\w-]+)/g)].map((m) => `${t} ${m[1]}`));
  assert.ok(dung.length >= 60, `chỉ thấy ${dung.length} chỗ dùng biến`);
  assert.deepEqual(dung.filter((d) => !co.has(d.split(' ')[1])), []);
});
