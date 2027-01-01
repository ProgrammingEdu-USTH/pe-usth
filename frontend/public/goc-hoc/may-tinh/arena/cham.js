import { rng, sinh, coLon, thuNho, nhuNhau, khop, gon } from './soi.js';

const SO_NGAU = 200;
const khuonCua = (de) => ({ kieu: de.kieu, vao: de.vao, ra: de.ra });

function dauVaoCham(de, r) {
  const ds = new Map(de.thu.map(([v]) => [JSON.stringify(v), v]));
  for (let i = 0; i < SO_NGAU; i++) { const v = sinh(de, r), k = JSON.stringify(v); if (!ds.has(k)) ds.set(k, v); }
  return [...ds.values()];
}

export async function chayViDu(de, code, chay) {
  const thu = de.thu.slice(0, de.soViDu);
  const [a] = await chay([code], khuonCua(de), thu.map((t) => t[0]));
  if (a.t !== 'defined') return { khongChay: a };
  return { kq: thu.map(([vao, can, hien], i) => ({ vao, cua: a.kq[i], can: { json: JSON.stringify(can), hien }, dat: nhuNhau(a.kq[i], { json: JSON.stringify(can) }) })) };
}

export async function thuDauVao(de, code, vao, chay) {
  const [a, b] = await chay([code, de.giai], khuonCua(de), [vao]);
  return { vao, cua: a.kq[0], can: b.kq[0], lo: !nhuNhau(a.kq[0], b.kq[0]) };
}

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
    dung: Math.min(dungCoDinh, tong - 1),
    tong, daThu: ds.length, ca, vi: chanDoan(de, code, a.kq.slice(0, tong)) ?? saiKieu(de, code, a.kq.slice(0, tong)),
  };
}

function chanDoan(de, code, kq) {
  const cua = kq.map(gon);
  const [l] = de.loi.filter((x) => cua.every((v, i) => khop(v, i in x.khac ? x.khac[i] : de.thu[i][1])))
    .map((x) => ({ x, chi: chiVaoMa(x, code) })).filter(({ chi }) => chi >= 0).sort((a, b) => b.chi - a.chi);
  return l ? { giang: l.x.giang, on: l.x.on } : null;
}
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
function chiVaoMa(l, code) {
  const cua = chuCua(code), sai = chuCua(l.code);
  let n = 0;
  for (const { 0: ca, 1: chu, index } of l.giang.matchAll(/`([^`]+)`/g)) {
    const can = chuCua(chu), it = l.giang.startsWith(' thứ hai', index + ca.length) ? 2 : 1;
    if (!(l.code ? can.every((x) => sai.includes(x)) : index === 0)) continue;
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

export function dienLoi({ loi, message, dong }, de) {
  const chu = loi ?? message ?? '', ten = chu.split(':')[0], o = dong ? ` ở dòng ${dong}` : '';
  if (ten === 'KhongDung') return { goc: null, cau: 'Mã chạy mãi không dừng. Xem lại điều kiện của vòng lặp: có lúc nào nó thành sai không?' };
  if (ten === 'ChuaGan') return { goc: null, cau: !de.ra ? 'Chưa thấy hàm `solve`. Giữ nguyên dòng `def solve(…):`.'
    : `Chạy xong mà chưa có biến \`${de.ra}\`. ${de.bai >= 'PY09' ? 'Kiểm tra tên biến; nếu dùng `if`/`elif` thì xem có bỏ sót trường hợp nào không, hay còn thiếu `else`.' : `Gán kết quả vào đúng tên đó, ví dụ \`${de.ra} = …\`.`}` };
  if (/after function definition/.test(chu)) return { goc: null, cau: 'Hàm chưa có dòng nào bên trong. Viết tiếp dưới dòng `def`, thụt vào 4 dấu cách.' };
  if (/^Không (được|hỗ trợ) /.test(chu)) return { goc: null, cau: `${chu.replace(/"([^"]+)"/g, '`$1`')} ở Đấu trường. Bỏ dòng đó rồi chạy lại.` };
  if (ten === 'KieuLa') return { goc: null, cau: `Kết quả đang là kiểu \`${chu.split(': ')[1]}\`, không phải kiểu đề cần. Xem lại cột "Kết quả đúng" ở ví dụ.` };
  return { goc: `${chu}${o}`, cau: BANG_LOI[ten] ?? null };
}
