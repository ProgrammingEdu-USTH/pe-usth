// ĐỒ THỊ "HỌC TRƯỚC" THEO TỪNG BÀI của bốn khoá, cho bộ luật ghép lộ trình (#114).
//
// Vì sao sinh tệp: quan hệ học trước nằm rải ở ba dạng nguồn mà trình duyệt không tải được, và chúng không lên Vercel:
//  · Python: `before[]` của từng bài trong scripts/pe-da/source/course.json (học phần = thứ tự trong `groups`);
//  · Database và nâng cao: dòng "Điều kiện trước:" / "Đã học:" ở đầu mỗi bài trong scripts/pe-doc/source;
//  · Machine Learning: `prereq` của từng bài trong studio-lessons.json (bài thứ i là ML{i}).
// Cách đọc giống hệt `suyRa()` của e2e/unit/lo-trinh-tong.test.mjs (bản đồ theo học phần), chỉ khác là giữ ở mức BÀI.
// Thời lượng: Python lấy `estimated_minutes` của bản dựng (scripts/pe-da/out/lessons.json), ba khoá tĩnh lấy
// `minutes` của doc-courses.json; 0 phút ghi `null` = CHƯA BIẾT, để giao diện không ước tính số tuần bằng số 0.
//
//   node scripts/lo-trinh/can-hoc-truoc.mjs          # ghi frontend/src/lib/lo-trinh/can-hoc-truoc.json
//   node scripts/lo-trinh/can-hoc-truoc.mjs --kiem   # chỉ so, thoát 1 nếu lệch
// `e2e/unit/lo-trinh-ghep.test.mjs` cũng so lại, nên tệp cũ không đi qua được bộ test.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const goc = (p) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const docJson = (p) => JSON.parse(readFileSync(goc(p), 'utf8'));
const DICH = goc('frontend/src/lib/lo-trinh/can-hoc-truoc.json');

export const KHOA = ['python_advanced', 'database', 'database_advanced', 'machine_learning'];

/** "C01-C02" → ["C01","C02"]; "AD03–AD05" → ba mã; mã đơn giữ nguyên. */
function moKhoang(s) {
  const m = /^([A-Z]+)(\d+)\s*[-–]\s*(?:[A-Z]+)?(\d+)$/.exec(s);
  if (!m) return [s];
  return Array.from({ length: +m[3] - +m[2] + 1 }, (_, k) => `${m[1]}${String(+m[2] + k).padStart(m[2].length, '0')}`);
}

/**
 * { khoa: [[mã, học phần (1-based), phút | null, [mã cần trước…]], …] } theo đúng thứ tự bài trong khoá.
 * Mã không có trong bốn khoá thì bị bỏ (ghi vào `boQua` để in ra), mã trùng giữa hai khoá thì ném lỗi:
 * bộ luật tra bài bằng mã trần, nên hai bài cùng mã là hai bài không phân biệt được.
 */
export function dungDoThi() {
  const DOC = docJson('frontend/src/lib/doc-courses.json');
  const course = docJson('scripts/pe-da/source/course.json');
  const dung = docJson('scripts/pe-da/out/lessons.json');
  const phutPy = new Map((Array.isArray(dung) ? dung : dung.lessons).map((b) => [b.lesson_code, b.estimated_minutes]));

  const bai = Object.fromEntries(KHOA.map((k) => [k, []]));
  const khoaCua = new Map();
  const them = (khoa, ma, phan, phut) => {
    if (khoaCua.has(ma)) throw new Error(`mã ${ma} có ở cả ${khoaCua.get(ma)} và ${khoa}`);
    khoaCua.set(ma, khoa);
    bai[khoa].push([ma, phan, typeof phut === 'number' && phut > 0 ? phut : null, []]);
  };

  // Python: thứ tự trong khoá = thứ tự trong `groups`.
  course.groups.forEach((g, i) => g.ids.forEach((id) => them('python_advanced', id, i + 1, phutPy.get(id))));
  for (const k of ['database', 'database_advanced', 'machine_learning']) {
    DOC[k].modules.forEach((m, i) => m.lessons.forEach((l) => them(k, l.code, i + 1, l.minutes)));
  }

  const theoMa = new Map(KHOA.flatMap((k) => bai[k].map((b) => [b[0], b])));
  const boQua = [];
  const noi = (ma, can) => {
    const b = theoMa.get(ma);
    // Chữ tự do ("SQL cơ bản", "AD01 khi đối chiếu SQL") là lời gợi ý, không phải quan hệ: bỏ như bản đồ theo học phần.
    // Chỉ mã ĐÚNG KHUÔN mà không có bài mới đáng in ra, vì đó là dấu hiệu nguồn trỏ một bài đã đổi mã.
    if (!theoMa.has(can)) { if (/^[A-Z]+\d+$/.test(can)) boQua.push(`${ma} ← ${can}`); return; }
    if (can !== ma && !b[3].includes(can)) b[3].push(can);
  };

  const beforeCua = new Map(course.lessons.map((l) => [l.id, l.before]));
  for (const [ma] of bai.python_advanced) for (const c of beforeCua.get(ma) ?? []) noi(ma, c);

  for (const k of ['database', 'database_advanced']) {
    for (const [ma] of bai[k]) {
      const dau = readFileSync(goc(`scripts/pe-doc/source/${k}/${ma}.md`), 'utf8').split('\n').slice(0, 6).join(' ');
      /* Câu kết thúc ở dấu chấm có khoảng trắng theo sau; dấu chấm trong `tệp.sql` không phải hết câu.
         "Học cùng" (các bài USTH*) cũng là cần trước: mở một mình thì bài nói về thứ người học chưa gặp. */
      const kq = /(?:(?:Điều kiện trước|Đã học):\s*|Học cùng\s+)(.*?)(?:\.\s|$)/.exec(dau);
      if (!kq) continue;
      /* `\b` của JavaScript không coi "à" là chữ, nên /\bvà\b/ không bao giờ khớp: tách bằng khoảng trắng. */
      for (const tho of kq[1].split(/[,;]|\svà\s/)) {
        const tok = tho.trim().replace(/\s+(?:của|trong) bộ 85 bài.*$/, '');
        for (const c of moKhoang(tok)) if (c) noi(ma, c);
      }
    }
  }

  const sl = docJson('scripts/pe-doc/source/machine_learning/studio-lessons.json').lessons;
  const tim = (o, ra = []) => {
    if (Array.isArray(o)) o.forEach((x) => tim(x, ra));
    else if (o && typeof o === 'object') for (const [key, v] of Object.entries(o)) { if (key === 'prereq' && typeof v === 'string') ra.push(v); else tim(v, ra); }
    return ra;
  };
  sl.forEach((b, i) => {
    const ma = `ML${String(i + 1).padStart(2, '0')}`;
    for (const chuoi of tim(b)) for (const tok of chuoi.split(/[,;]/)) if (tok.trim()) noi(ma, tok.trim());
  });

  return { bai, boQua };
}

/** Một bài một dòng: diff đọc được khi giáo trình đổi. */
export function ghiChuoi(bai) {
  const khoi = KHOA.map((k) => `  "${k}": [\n${bai[k].map((b) => `    ${JSON.stringify(b)}`).join(',\n')}\n  ]`);
  return `{\n${khoi.join(',\n')}\n}\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { bai, boQua } = dungDoThi();
  const moi = ghiChuoi(bai);
  if (process.argv.includes('--kiem')) {
    const cu = readFileSync(DICH, 'utf8').replace(/\r\n/g, '\n');
    if (cu !== moi) {
      console.error('can-hoc-truoc.json LỆCH với nguồn — chạy: node scripts/lo-trinh/can-hoc-truoc.mjs');
      process.exit(1);
    }
  } else {
    writeFileSync(DICH, moi);
  }
  const tong = KHOA.reduce((s, k) => s + bai[k].length, 0);
  const canh = KHOA.reduce((s, k) => s + bai[k].reduce((t, b) => t + b[3].length, 0), 0);
  console.log(`${tong} bài · ${canh} quan hệ học trước · ${boQua.length} mã không có trong bốn khoá${boQua.length ? `: ${boQua.join(', ')}` : ''}`);
}
