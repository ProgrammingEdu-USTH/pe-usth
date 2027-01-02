import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import { moiRule } from './_css-rule.mjs';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

function moiCss(thuMuc = 'src') {
  const ra = [];
  for (const m of readdirSync(join(GOC, thuMuc), { withFileTypes: true })) {
    const p = `${thuMuc}/${m.name}`;
    if (m.isDirectory()) ra.push(...moiCss(p));
    else if (m.name.endsWith('.css')) ra.push(p);
  }
  return ra;
}

const NGOAI_TAM = {
  'src/components/goc-hoc/scene.css':
    'Góc học — ràng buộc đứng của vòng lặp cấm đầu tư vào bề mặt này (dashboard / '
    + 'Góc học / minigame / leaderboard: nghiên cứu kết luận bằng chứng hướng âm '
    + 'hoặc không có). 13 rule `:hover`, trong đó `.bk:not(.lock):hover` đổi '
    + '`transform: translateY(-8px)` — tức nó CÓ dính, chỉ là ngoài phạm vi.',
  'src/components/python-studio/studio.module.css':
    'PythonStudio — component đã khai CHẾT-MÀ-GIỮ ở vòng #142 (`/lesson/python` nay '
    + '404 ở MỌI tham số, 0 chỗ mount). 2 rule `:hover`. Sửa CSS của một component '
    + 'không ai tới là việc không có người dùng; nó nằm trong danh sách bốn việc '
    + 'phải làm nếu có ngày hồi sinh demo.',
};

const laGuard = (media) => media !== null
  && media.includes('hover: hover') && media.includes('pointer: fine');

function hoverCua(p) {
  const ra = [];
  for (const r of moiRule(readFileSync(join(GOC, p), 'utf8'))) {
    for (const sel of r.sels) {
      if (sel.includes(':hover')) ra.push({ sel, media: r.media });
    }
  }
  return ra;
}

test('hover cảm ứng: phép duyệt tìm được tệp và rule (tự kiểm)', () => {
  const tep = moiCss();
  assert.ok(tep.length >= 10, `chỉ duyệt được ${tep.length} tệp .css trong src/`);
  const coHover = tep.filter((p) => hoverCua(p).length);
  assert.ok(coHover.length >= 8, `chỉ thấy ${coHover.length} tệp có \`:hover\``);
  const tongRule = coHover.reduce((n, p) => n + hoverCua(p).length, 0);
  assert.ok(tongRule >= 30, `chỉ thấy ${tongRule} rule \`:hover\` — phép bóc trượt?`);
});

test('hover cảm ứng: mọi `:hover` nằm trong guard con trỏ thật, hoặc tệp được KHAI', () => {
  const chuaGuard = [];
  const daGuard = new Map();
  for (const p of moiCss()) {
    const rs = hoverCua(p);
    if (!rs.length) continue;
    const g = rs.filter((r) => laGuard(r.media)).length;
    if (g) daGuard.set(p, g);
    if (NGOAI_TAM[p]) continue;
    const theoSel = new Map();
    for (const r of rs) {
      if (!theoSel.has(r.sel)) theoSel.set(r.sel, []);
      theoSel.get(r.sel).push(r.media);
    }
    for (const [sel, medias] of theoSel) {
      if (medias.some(laGuard)) continue;
      const cho = medias.map((m) => (m === null ? 'tầng gốc' : `@media ${m}`)).join(' · ');
      chuaGuard.push(`${p} → ${sel}  [${cho}]`);
    }
  }
  assert.deepEqual(
    chuaGuard, [],
    `RULE \`:hover\` KHÔNG NẰM TRONG \`@media (hover: hover) and (pointer: fine)\`:\n   `
    + chuaGuard.join('\n   ')
    + '\n   Trên màn cảm ứng `:hover` DÍNH LẠI sau cú chạm — đo được nút không guard '
    + 'còn `:hover` true và nền hover sau khi ngón tay rời. Bọc nó, hoặc khai cả TỆP '
    + 'vào `NGOAI_TAM` kèm lý do.',
  );

  const loiThoi = Object.keys(NGOAI_TAM).filter((p) => {
    const rs = hoverCua(p);
    if (rs.length === 0) return true;
    const theoSel = new Map();
    for (const r of rs) theoSel.set(r.sel, [...(theoSel.get(r.sel) || []), r.media]);
    return [...theoSel.values()].every((ms) => ms.some(laGuard));
  });
  assert.deepEqual(
    loiThoi, [],
    `NGOẠI LỆ ĐÃ LỖI THỜI — tệp này nay không còn rule \`:hover\` nào ngoài guard: `
    + `${loiThoi.join(', ')}. Gỡ dòng khai đi, nếu không danh sách chỉ dài ra rồi `
    + 'thành chỗ giấu rác.',
  );

  const tongGuard = [...daGuard.values()].reduce((a, b) => a + b, 0);
  assert.ok(
    tongGuard >= 20,
    `chỉ thấy ${tongGuard} rule \`:hover\` đã guard — phép đọc \`@media\` trượt?`,
  );
});

test('hover cảm ứng: mỗi lý do NGOÀI TẦM phải nói ra số rule và vì sao', () => {
  for (const [p, vi] of Object.entries(NGOAI_TAM)) {
    assert.ok(
      moiCss().includes(p),
      `\`NGOAI_TAM\` khai \`${p}\` nhưng không có tệp nào tên đó trong src/ — `
      + 'tệp đã đổi tên hoặc bị xoá thì gỡ dòng khai.',
    );
    assert.ok(vi.length >= 120, `lý do cho \`${p}\` quá ngắn (${vi.length} ký tự)`);
    assert.match(vi, /\d/, `lý do cho \`${p}\` không mang một con số nào`);
  }
});

test('hover cảm ứng: `a:hover` TOÀN CỤC của edu-theme.css nằm trong guard — nó ghi đè màu chữ MỌI liên kết có class', () => {
  const rs = moiRule(readFileSync(join(GOC, 'public/static/css/edu-theme.css'), 'utf8'))
    .filter((r) => r.sels.includes('a:hover'));
  assert.ok(rs.length >= 1, 'không tìm thấy rule `a:hover` trong edu-theme.css — đổi tên thì sửa ca này, đừng gỡ nó');
  for (const r of rs) {
    assert.ok(
      laGuard(r.media),
      '`a:hover` toàn cục phải nằm trong `@media (hover: hover) and (pointer: fine)`: trên cảm ứng nó '
      + 'dính lại và ghi đè màu chữ của mọi liên kết có class (nút Thử ngay trong IDE: 2,01:1 ban đêm).',
    );
  }
});
