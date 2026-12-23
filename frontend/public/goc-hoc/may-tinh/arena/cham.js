// CHẤM: đúng hay sai, và nếu sai thì sai Ở ĐÂU.
//
// Mã người chơi và lời giải mẫu cùng chạy trên bài thử của đề và 200 đầu vào ngẫu nhiên mới ở mỗi lần nộp. Có chỗ khác nhau
// thì thu nhỏ đầu vào đó tới khi không nhỏ hơn được nữa, rồi chạy lại một lần cuối để chắc nó vẫn làm mã sai. Người chơi nhận
// một ví dụ cụ thể thay cho "đúng 8/12".
//
// Đầu vào ngẫu nhiên còn chặn kiểu viết riêng cho bài thử (`if n == 3: ra = 7`). Đây là máy so kết quả chứ không phải chứng
// minh: qua hết thì nói "không tìm thấy đầu vào nào làm sai", đừng nói "chắc chắn đúng".
//
// `chay(ma[], khuon, dauVao[])` được đưa từ ngoài vào: trang dùng soi() của grader.js, test dùng Pyodide trong Node.
import { rng, sinh, coLon, thuNho, nhuNhau, khop, gon } from './soi.js';

const SO_NGAU = 200;
const khuonCua = (de) => ({ kieu: de.kieu, vao: de.vao, ra: de.ra });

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
  const khuon = khuonCua(de), tong = de.thu.length, r = rng(hat);
  const ds = [...de.thu.map((t) => t[0]), ...Array.from({ length: SO_NGAU }, () => sinh(de, r))];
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
    tong, daThu: ds.length, ca, vi: chanDoan(de, code, a.kq.slice(0, tong)),
  };
}

/**
 * Mã người chơi cho ra ĐÚNG NHỮNG kết quả sai của một bản sai đã biết, trên mọi bài thử, thì nói được nó sai kiểu gì. Khác
 * một kết quả thôi cũng không đoán: đoán sai nguyên nhân thì người mới học đi sửa nhầm chỗ.
 *
 * Cùng kết quả sai chưa chắc cùng cách viết: `x > 14` và `x >= 15` sai như nhau. Lời giảng mở đầu bằng một chữ trong mã
 * ("`>=` tính cả…") là nói về chính chữ đó, nên mã người chơi phải có nó thì câu ấy mới dùng được.
 */
function chanDoan(de, code, kq) {
  const cua = kq.map(gon), chu = new Set(code.match(/\w+|[<>=!/*%+-]+|\S/g));
  const l = de.loi
    .filter((x) => cua.every((v, i) => khop(v, i in x.khac ? x.khac[i] : de.thu[i][1])))
    .map((x) => ({ x, noi: /^`([^`]+?)(?:\(\))?`/.exec(x.giang)?.[1] }))
    .filter(({ noi }) => !noi || chu.has(noi) || (/\W\w/.test(noi) && code.includes(noi)))
    .sort((a, b) => !!b.noi - !!a.noi)[0]?.x;
  return l ? { giang: l.giang, on: l.on } : null;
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
  if (ten === 'ChuaGan') return { goc: null, cau: de.ra ? `Chạy xong mà chưa có biến \`${de.ra}\`. Gán kết quả vào đúng tên đó, ví dụ \`${de.ra} = …\`` : 'Chưa thấy hàm `solve`. Giữ nguyên dòng `def solve(…):`.' };
  if (ten === 'KieuLa') return { goc: null, cau: `Kết quả đang là kiểu \`${chu.split(': ')[1]}\`, không phải kiểu đề cần. Xem lại cột "Kết quả" ở ví dụ.` };
  return { goc: `${chu}${o}`, cau: BANG_LOI[ten] ?? null };
}
