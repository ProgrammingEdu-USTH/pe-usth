/**
 * QUYỂN SÁCH VẼ LẠI (22/12/2026): tranh bìa và cách chia trang.
 *
 * Tranh bìa là một phép đếm: số mảnh bằng số chặng, mảnh nào xong thì dát vàng. Sai số mảnh là bìa nói sai tiến độ mà
 * nhìn không ra. Chia trang cũng vậy: rơi một bài giữa hai cặp trang thì người học không bao giờ biết bài đó có thật.
 *
 * Chạy: cd frontend && npm run test:unit
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildSpreads, findSpread, pageSize } from '../../src/components/bookshelf/book-pages.ts';
import { ART, COVER_H, COVER_W, coverArt } from '../../src/components/bookshelf/cover-art.ts';
import { splitLessonTitle } from '../../src/lib/goc-hoc.ts';
import { moiRule } from './_css-rule.mjs';

const GOC = fileURLToPath(new URL('../../', import.meta.url));
const doc = (p) => readFileSync(`${GOC}${p}`, 'utf8').replace(/\r\n/g, '\n');
const json = (p) => JSON.parse(doc(p));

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

test('tranh bìa: số mảnh luôn bằng số chặng, và mọi nét nằm trong khung bìa', () => {
  for (const [slug, chang] of Object.entries(KHOA)) {
    assert.ok(chang.length >= 5, `${slug}: chỉ đọc được ${chang.length} chặng`);
    // Từ 1 tới 14 chặng: giáo trình thêm hay bớt chặng thì không ai phải vẽ lại.
    for (let n = 1; n <= 14; n += 1) {
      const tranh = coverArt(slug, n);
      assert.equal(tranh.pieces.length, n, `${slug} ${n} chặng`);
      const diem = [];
      if (tranh.kind === 'stack') for (const p of tranh.pieces) diem.push([p.cx - tranh.rx, p.y - tranh.ry], [p.cx + tranh.rx, p.y + tranh.thick + tranh.ry]);
      if (tranh.kind === 'tree') for (const p of tranh.pieces) diem.push([p.x, p.y], [p.x + p.w, p.y + p.h]);
      if (tranh.kind === 'snake') {
        for (const d of tranh.pieces) {
          const [, x, y, to] = /^M([\d.]+) ([\d.]+)H([\d.]+)/.exec(d);
          diem.push([+x, +y], [+to, +y]);
        }
        diem.push([tranh.head.x + 90 * tranh.head.dir, tranh.head.y]);
      }
      if (tranh.kind === 'contour') {
        for (const d of tranh.pieces) for (const m of d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)) diem.push([+m[1], +m[2]]);
        for (const p of tranh.descent) diem.push([p.x, p.y]);
      }
      assert.ok(diem.length >= n, `${slug}: không bóc được toạ độ nào`);
      for (const [x, y] of diem) {
        // Gáy sách chiếm 60 đơn vị bên trái; phía trên là tên khoá, phía dưới là dòng số bài.
        assert.ok(x >= 60 && x <= COVER_W && y >= ART.top - 60 && y <= COVER_H - 90, `${slug} ${n} chặng: (${x}, ${y}) ra ngoài khung`);
      }
    }
  }
});

test('cây chỉ mục: mỗi nút trỏ tới một nút cha đứng trước và nằm phía trên nó', () => {
  for (let n = 1; n <= 14; n += 1) {
    const { pieces } = coverArt('database-advanced', n);
    pieces.forEach((p, i) => {
      if (i === 0) return assert.equal(p.parent, null);
      assert.ok(p.parent < i, `${n} chặng: nút ${i} trỏ tới ${p.parent}`);
      assert.ok(pieces[p.parent].y + pieces[p.parent].h <= p.y, `${n} chặng: nút ${i} không nằm dưới nút cha`);
    });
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

test('bìa nào cũng đọc được: tên khoá đạt 4,5:1, mảnh tranh và mảnh dát vàng đạt 3:1 trên nền vải', () => {
  const luat = moiRule(doc('public/static/css/bookshelf-tokens.css'));
  const bien = (sel) =>
    Object.fromEntries(
      luat
        .filter((r) => r.media === null && r.sels.includes(sel))
        .flatMap((r) => [...r.than.matchAll(/(--bs-[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()])),
    );
  for (const slug of Object.keys(KHOA)) {
    const t = { ...bien(':root'), ...bien(`[data-course="${slug}"]`) };
    for (const [chu, san] of [['--bs-ink', 4.5], ['--bs-print', 3], ['--bs-foil', 3]]) {
      const r = tuongPhan(t[chu], t['--bs-cover']);
      assert.ok(r >= san, `${slug}: ${chu} trên bìa = ${r.toFixed(2)}, cần ${san}`);
    }
  }
});

test('mọi biến --bs-* mà sách dùng đều có khai: gõ sai tên thì màu rơi về mặc định mà không ai báo', () => {
  const co = new Set([...doc('public/static/css/bookshelf-tokens.css').matchAll(/(--bs-[\w-]+)\s*:/g)].map((m) => m[1]));
  const TEP = ['BookCoverStage.tsx', 'CoverDrawing.tsx', 'BookSpreads.tsx', 'BookScroll.tsx', 'LessonRow.tsx', 'book.module.css', 'cover.module.css', 'cover-stage.module.css', 'shell.module.css', 'bookshelf.module.css'];
  const dung = TEP.flatMap((t) => [...doc(`src/components/bookshelf/${t}`).matchAll(/var\((--bs-[\w-]+)/g)].map((m) => `${t} ${m[1]}`));
  assert.ok(dung.length >= 60, `chỉ thấy ${dung.length} chỗ dùng biến`);
  assert.deepEqual(dung.filter((d) => !co.has(d.split(' ')[1])), []);
});
