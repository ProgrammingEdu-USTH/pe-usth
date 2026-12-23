// CHẤM: đúng hay sai, và nếu sai thì sai Ở ĐÂU.
//
// Mã người chơi và lời giải mẫu cùng chạy trên bài thử của đề và 200 đầu vào ngẫu nhiên mới ở mỗi lần nộp. Có chỗ khác nhau
// thì thu nhỏ đầu vào đó tới khi không nhỏ hơn được nữa, rồi chạy lại một lần cuối để chắc nó vẫn làm mã sai. Người chơi nhận
// một ví dụ cụ thể thay cho "đúng 8/12". Hỏi tiếp "vì sao" thì có hai lớp, lớp nào cũng dựa trên mã đã chạy: khớp một kiểu sai
// đã biết (chanDoan), không thì sửa thử từng chỗ trong mã (timChoSua). Cả hai không ra thì nói chưa chắc.
//
// Đầu vào ngẫu nhiên còn chặn kiểu viết riêng cho bài thử (`if n == 3: ra = 7`). Đây là máy so kết quả chứ không phải chứng
// minh: qua hết thì nói "không tìm thấy đầu vào nào làm sai", đừng nói "chắc chắn đúng".
//
// `chay(ma[], khuon, dauVao[])` được đưa từ ngoài vào: trang dùng soi() của grader.js, test dùng Pyodide trong Node.
import { rng, sinh, coLon, thuNho, nhuNhau, khop, gon } from './soi.js';

const SO_NGAU = 200;
const khuonCua = (de) => ({ kieu: de.kieu, vao: de.vao, ra: de.ra });

/** Đầu vào của một lần chấm: bài thử của đề đứng trước, rồi các đầu vào ngẫu nhiên. Không cái nào lặp lại, để số báo cho người chơi là số thật. */
function dauVaoCham(de, r) {
  const ds = new Map(de.thu.map(([v]) => [JSON.stringify(v), v]));
  for (let i = 0; i < SO_NGAU; i++) { const v = sinh(de, r), k = JSON.stringify(v); if (!ds.has(k)) ds.set(k, v); }
  return [...ds.values()];
}

/** Chạy thử trên các ví dụ: [{vao, cua, can, dat}], hoặc {khongChay}. */
export async function chayViDu(de, code, chay) {
  const thu = de.thu.slice(0, de.soViDu);
  const [a] = await chay([code], khuonCua(de), thu.map((t) => t[0]));
  if (a.t !== 'defined') return { khongChay: a };
  return { kq: thu.map(([vao, can, hien], i) => ({ vao, cua: a.kq[i], can: { json: JSON.stringify(can), hien }, dat: nhuNhau(a.kq[i], { json: JSON.stringify(can) }) })) };
}

/** Một đầu vào có làm bản sai lộ ra không (bước 1 của Bắt lỗi). */
export async function thuDauVao(de, code, vao, chay) {
  const [a, b] = await chay([code, de.giai], khuonCua(de), [vao]);
  return { vao, cua: a.kq[0], can: b.kq[0], lo: !nhuNhau(a.kq[0], b.kq[0]) };
}

/**
 * Chấm một bài nộp:
 *   {loai: 'khong-chay', loi}                              mã sai cú pháp hoặc dùng thứ bị cấm: chưa tính là nộp sai
 *   {loai: 'dat', dung, tong, daThu}
 *   {loai: 'sai', dung, tong, daThu, ca: {vao, cua, can}, vi: {giang, on} | null}
 */
export async function chamBai(de, code, chay, hat = (Math.random() * 2 ** 32) >>> 0) {
  const khuon = khuonCua(de), tong = de.thu.length, ds = dauVaoCham(de, rng(hat));
  const [a, b] = await chay([code, de.giai], khuon, ds);
  if (a.t !== 'defined') return { loai: 'khong-chay', loi: a };

  const lech = ds.map((_, i) => !nhuNhau(a.kq[i], b.kq[i]));
  const hong = ds.map((_, i) => i).filter((i) => lech[i] && !a.kq[i].bo);
  if (!hong.length) return { loai: 'dat', dung: tong, tong, daThu: ds.length };

  const dungCoDinh = lech.slice(0, tong).filter((x) => !x).length;
  const dau = hong.reduce((x, y) => (coLon(ds[y]) < coLon(ds[x]) ? y : x));
  const haiBen = async (vs) => { const [x, y] = await chay([code, de.giai], khuon, vs); return vs.map((vao, i) => ({ vao, cua: x.kq[i], can: y.kq[i] })); };
  const nho = await thuNho(de, ds[dau], async (vs) => (await haiBen(vs)).map((c) => !c.cua.bo && !nhuNhau(c.cua, c.can)));
  const [ca] = await haiBen([nho]);
  return {
    loai: 'sai',
    dung: Math.min(dungCoDinh, tong - 1), // qua hết bài thử mà hỏng ở đầu vào mới thì vẫn là chưa xong
    tong, daThu: ds.length, ca, vi: chanDoan(de, code, a.kq.slice(0, tong)) ?? saiKieu(de, code, a.kq.slice(0, tong)),
  };
}

/**
 * Mã người chơi cho ra ĐÚNG NHỮNG kết quả sai của một bản sai đã biết, trên mọi bài thử, thì nói được nó sai kiểu gì. Khác
 * một kết quả thôi cũng không đoán: đoán sai nguyên nhân thì người mới học đi sửa nhầm chỗ.
 *
 * Cùng kết quả sai chưa chắc cùng cách viết: `x > 14` và `x >= 15` sai như nhau. Nên chữ nào trong lời giảng là chữ của bản sai
 * (`>=`, `cao`, `if` thứ hai) thì mã người chơi cũng phải có nó, không thì lời giảng đang nói về mã của người khác. Còn nhiều
 * kiểu cùng khớp thì lấy lời giảng chỉ được vào nhiều chữ trong mã nhất.
 */
function chanDoan(de, code, kq) {
  const cua = kq.map(gon);
  const [l] = de.loi.filter((x) => cua.every((v, i) => khop(v, i in x.khac ? x.khac[i] : de.thu[i][1])))
    .map((x) => ({ x, chi: chiVaoMa(x, code) })).filter(({ chi }) => chi >= 0).sort((a, b) => b.chi - a.chi);
  return l ? { giang: l.x.giang, on: l.x.on } : null;
}
/** Mọi bài thử đều ra sai KIỂU (chuỗi thay cho số, hay hàm không trả gì về): nhìn kết quả là chắc, không phải đoán. */
function saiKieu(de, code, kq) {
  if (kq.some((x) => x.json === undefined)) return null;
  const cua = kq.map(gon), can = de.thu.map((t) => t[1]);
  const het = (a, b) => cua.every((v) => typeof v === a) && can.every((v) => typeof v === b);
  if (de.kieu === 'ham' && cua.every((v) => v === null) && !can.includes(null)) {
    return { on: 'PY16', giang: `Hàm chạy xong mà không trả gì về. ${/\breturn\b/.test(code) ? 'Có `return`, nhưng chưa trả ra giá trị nào' : /\bprint\s*\(/.test(code) ? '`print` chỉ in ra màn hình; muốn trả kết quả về thì dùng `return`' : 'Thêm `return` kèm kết quả'}.` };
  }
  const dungGiaTri = cua.every((v, i) => String(v).trim() !== '' && Number(v) === Number(can[i])) ? ' Giá trị thì đúng rồi.' : '';
  if (het('string', 'number')) return { on: 'PY04', giang: `Kết quả đang là chuỗi, còn đề cần một con số.${dungGiaTri}` };
  if (het('number', 'string')) return { on: 'PY04', giang: `Kết quả đang là con số, còn đề cần một chuỗi.${dungGiaTri}` };
  return null;
}
const chuCua = (code) => (code ?? '').match(/\w+|[<>=!/*%+-]+|[^\s\w]/g) ?? [];
/** Số chữ trong lời giảng chỉ vào mã người chơi, hoặc -1 nếu có chữ nói về thứ họ không viết. */
function chiVaoMa(l, code) {
  const cua = chuCua(code), sai = chuCua(l.code);
  let n = 0;
  for (const { 0: ca, 1: chu, index } of l.giang.matchAll(/`([^`]+)`/g)) {
    const can = chuCua(chu), it = l.giang.startsWith(' thứ hai', index + ca.length) ? 2 : 1;
    if (!(l.code ? can.every((x) => sai.includes(x)) : index === 0)) continue; // nói về cách làm ĐÚNG: mã sai không có là phải
    if (!can.every((x) => cua.filter((y) => y === x).length >= it)) return -1;
    n++;
  }
  return n;
}

const NHIN = {
  'so-sanh': 'dấu so sánh', 'va-hoac': '`and`, `or`, `not`', 'phep-tinh': 'phép tính', ngoac: 'dấu ngoặc', gan: 'dấu gán (`=`, `+=` hay `-=`)',
  'con-so': 'con số', 'ten-bien': 'tên biến', lap: '`break` và `continue`', range: 'chỗ kết thúc của `range`', nhanh: '`if` và `elif`', 'thut-le': 'độ thụt lề',
  dem: 'phần cộng thêm: đang đếm hay đang cộng dồn?', 'ep-kieu': 'chỗ đổi kiểu bằng `int` hay `float`', 'vi-tri': 'phần tử đầu và phần tử cuối',
};
/**
 * Sửa thử từng chỗ trong mã đã nộp: {dong: [dòng…], nhin: câu gợi chỗ cần nhìn, loi, daThu, soCach}. `dong` rỗng nghĩa là không cách
 * nào đúng hết, và khi đó đừng đoán. Không trả bản đã sửa: người học biết dòng rồi thì tự sửa. `loi` là kiểu sửa (khoá của NHIN) ghi
 * vào hồ sơ người học, chỉ có khi mọi cách sửa được đều cùng một kiểu.
 *
 * `sua` lọc bằng bài thử của đề (sua-mot-cho.js); ở đây chạy lại các bản còn lại trên đầu vào mới, vì qua 12 bài thử vẫn có thể là tình cờ.
 */
export async function timChoSua(de, code, chay, sua, hat = (Math.random() * 2 ** 32) >>> 0) {
  const khuon = khuonCua(de), tong = de.thu.length, ds = dauVaoCham(de, rng(hat));
  const [{ kq: can }] = await chay([de.giai], khuon, ds);
  const { ban, soCach } = await sua(code, khuon, ds.slice(0, tong), can.slice(0, tong).map((x) => JSON.parse(x.json)));
  const kq = ban.length ? await chay(ban.map((x) => x.code), khuon, ds) : [];
  const dat = ban.filter((_, i) => kq[i].kq?.every((x, j) => nhuNhau(x, can[j])));
  const loai = [...new Set(dat.map((x) => x.loai))];
  return {
    dong: [...new Set(dat.map((x) => x.dong))].sort((a, b) => a - b), nhin: loai.length ? `Nhìn kỹ ${loai.map((x) => NHIN[x]).join(' hoặc ')}.` : '',
    loi: loai.length === 1 ? loai[0] : null, daThu: ds.length, soCach,
  };
}

/* ---------- lỗi Python thành câu tiếng Việt ---------- */
// Cùng lời với BANG_LOI ở src/lib/loi-python.ts (trang tĩnh không import được .ts); arena-cham.test.mjs giữ hai bảng khớp nhau.
export const BANG_LOI = {
  NameError: 'Python chưa biết tên này: bạn chưa gán nó, gõ sai chính tả (chữ hoa chữ thường có phân biệt), hoặc dùng nó trước dòng gán.',
  TypeError: 'Phép tính hoặc hàm nhận sai KIỂU dữ liệu — ví dụ cộng chuỗi với số, hoặc gọi hàm với sai số lượng đối số.',
  ValueError: 'Giá trị có kiểu đúng nhưng nội dung không hợp lệ — ví dụ int("abc"), hoặc bỏ một giá trị không có trong danh sách.',
  KeyError: 'Từ điển (hoặc bảng) không có khoá này: kiểm tra chính tả của khoá và xem khoá đã được thêm vào chưa.',
  IndexError: 'Vị trí nằm ngoài danh sách: chỉ số bắt đầu từ 0, nên vị trí cuối cùng là len(...) - 1.',
  IndentationError: 'Thụt lề sai: các dòng trong cùng một khối phải thụt đều nhau (thường 4 dấu cách), và dòng ngay sau dấu hai chấm phải thụt vào.',
  TabError: 'Dấu tab và dấu cách bị trộn khi thụt lề: chỉ dùng một loại, nên dùng 4 dấu cách.',
  SyntaxError: 'Câu lệnh viết sai cú pháp — thường là thiếu dấu ngoặc, dấu nháy hoặc dấu hai chấm. Xem dòng được báo và dòng ngay trước nó.',
  ZeroDivisionError: 'Có một phép chia cho 0: kiểm tra mẫu số trước khi chia.',
  AttributeError: 'Đối tượng này không có thuộc tính hoặc phương thức đó: kiểm tra chính tả và xem nó đang là kiểu gì.',
};

/** {goc: dòng lỗi Python nguyên văn hoặc null, cau: câu tiếng Việt} */
export function dienLoi({ loi, message, dong }, de) {
  const chu = loi ?? message ?? '', ten = chu.split(':')[0], o = dong ? ` ở dòng ${dong}` : '';
  if (ten === 'KhongDung') return { goc: null, cau: 'Mã chạy mãi không dừng. Xem lại điều kiện của vòng lặp: có lúc nào nó thành sai không?' };
  // Từ PY09 (if/elif) trở đi, hay gặp nhất là có gán mà không nhánh nào chạy: nói "gán vào đúng tên" thì sai hẳn chỗ
  if (ten === 'ChuaGan') return { goc: null, cau: !de.ra ? 'Chưa thấy hàm `solve`. Giữ nguyên dòng `def solve(…):`.'
    : `Chạy xong mà chưa có biến \`${de.ra}\`. ${de.bai >= 'PY09' ? 'Kiểm tra tên biến; nếu dùng `if`/`elif` thì xem có bỏ sót trường hợp nào không, hay còn thiếu `else`.' : `Gán kết quả vào đúng tên đó, ví dụ \`${de.ra} = …\`.`}` };
  if (/after function definition/.test(chu)) return { goc: null, cau: 'Hàm chưa có dòng nào bên trong. Viết tiếp dưới dòng `def`, thụt vào 4 dấu cách.' };
  if (/^Không (được|hỗ trợ) /.test(chu)) return { goc: null, cau: `${chu.replace(/"([^"]+)"/g, '`$1`')} ở Đấu trường. Bỏ dòng đó rồi chạy lại.` };
  if (ten === 'KieuLa') return { goc: null, cau: `Kết quả đang là kiểu \`${chu.split(': ')[1]}\`, không phải kiểu đề cần. Xem lại cột "Kết quả đúng" ở ví dụ.` };
  return { goc: `${chu}${o}`, cau: BANG_LOI[ten] ?? null };
}
