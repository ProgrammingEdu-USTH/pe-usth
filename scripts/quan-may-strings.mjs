/**
 * Liệt kê mọi câu chữ hai ngôn ngữ của Quán Mây, kèm tập hay vụ việc chứa nó.
 *
 * Gói sở thích thay chữ theo CÂU GỐC tiếng Việt (xem public/quan-may/themes.js), nên người viết gói cần
 * đúng danh sách câu gốc, và ca test cần cùng danh sách đó để bắt khoá đã cũ. Cả hai đọc từ tệp này.
 *
 *   node scripts/quan-may-strings.mjs [ep2 case-a …]      in danh sách dạng JSON
 */
import { readFileSync } from 'fs';
import { createRequire } from 'module';
import { dirname, join } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = join(ROOT, 'frontend', 'public', 'quan-may');
const ts = createRequire(join(ROOT, 'frontend', 'package.json'))('typescript');

/** Chuỗi thường giữ nguyên; chuỗi mẫu đổi mỗi chỗ chèn thành `{}`. Trả mảng vì `a ? 'x' : 'y'` cho hai câu. */
function texts(node) {
  if (!node) return [];
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text];
  if (ts.isTemplateExpression(node)) return [node.head.text + node.templateSpans.map((s) => `{}${s.literal.text}`).join('')];
  if (ts.isConditionalExpression(node)) return [...texts(node.whenTrue), ...texts(node.whenFalse)];
  if (ts.isParenthesizedExpression(node)) return texts(node.expression);
  return [];
}

export function strings() {
  const files = [...readFileSync(join(PAGE, 'index.html'), 'utf8').matchAll(/<script src="\/quan-may\/([\w-]+\.js)"><\/script>/g)].map((m) => m[1]);
  const found = [];
  for (const file of files) {
    if (file.startsWith('theme')) continue;
    const source = readFileSync(join(PAGE, file), 'utf8');
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    /* vùng: khối "Episode N ·" của quan-may.js, khoá epN trong bảng của world.js, tệp riêng của đề và vụ việc */
    const marks = [...source.matchAll(/\/\* Episode (\d+) ·/g)].map((m) => [m.index, `ep${m[1]}`]);
    const end = source.indexOf('function renderChrome');
    const byFile = file.match(/^(?:solo-)?(ep\d+|case-[abc])\.js$/)?.[1];
    const regionOf = (node, owner) => {
      if (byFile) return byFile;
      if (owner) return owner;
      const at = node.getStart(tree);
      const mark = marks.filter(([i]) => i <= at).at(-1);
      return mark && (end < 0 || at < end) ? mark[1] : 'chung';
    };
    const add = (node, owner, vi, en) => texts(vi).forEach((v, i) => found.push({ file, region: regionOf(node, owner), vi: v, en: texts(en)[i] ?? v }));
    const walk = (node, owner) => {
      if (ts.isPropertyAssignment(node) && /^(ep\d+)$/.test(node.name.getText(tree))) owner = node.name.getText(tree);
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
        const name = node.expression.text, args = node.arguments;
        if ((name === 'O' || name === 'drink') && args.length >= 2) add(node, owner, args[0], args[1]);
        /* câu trả lời phỏng vấn: A(vi, en, điểm, sao, phản-hồi-vi, phản-hồi-en) */
        if (name === 'A' && file === 'quan-may.js' && args.length >= 6) { add(node, 'ep10', args[0], args[1]); add(node, 'ep10', args[4], args[5]); }
        /* bản đồ môn: E(mã, cơ-chế, tên-vi, tên-en, câu-móc-vi, câu-móc-en) */
        if (name === 'E' && file === 'quan-may.js' && args.length >= 6) { add(node, 'bando', args[2], args[3]); add(node, 'bando', args[4], args[5]); }
        /* câu đoán: G(vi, en, [[vi, en]…], đáp án, vì-sao-vi, vì-sao-en) */
        if (name === 'G' && args.length >= 6) {
          add(node, owner, args[0], args[1]);
          args[2].elements.forEach((pair) => add(pair, owner, pair.elements[0], pair.elements[1]));
          add(node, owner, args[4], args[5]);
        }
        /* bài ghép: R([term vi, term en, nghĩa vi, nghĩa en]…) */
        if (name === 'R' && file === 'world.js') args.filter(ts.isArrayLiteralExpression).forEach((row) => { add(row, owner, row.elements[0], row.elements[1]); add(row, owner, row.elements[2], row.elements[3]); });
      }
      ts.forEachChild(node, (child) => walk(child, owner));
    };
    walk(tree);
  }
  /* cùng một câu dùng ở nhiều chỗ chỉ cần một dòng thay */
  const seen = new Set();
  return found.filter((s) => s.vi && !seen.has(`${s.region}|${s.vi}`) && seen.add(`${s.region}|${s.vi}`));
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const pick = process.argv.slice(2);
  console.log(JSON.stringify(strings().filter((s) => !pick.length || pick.includes(s.region)), null, 1));
}
