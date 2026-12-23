// SOI: sinh đầu vào cho một đề, và thu nhỏ một đầu vào làm mã sai cho tới khi không nhỏ hơn được nữa.
//
// Hàm thuần, không đụng DOM hay Python: trình duyệt và bộ dựng đề (scripts/arena/dung.mjs) dùng CÙNG tệp này, nên đầu vào
// nhỏ nhất tìm được lúc dựng cũng là thứ người chơi tìm được.
//
// Mỗi đầu vào của đề khai một khuôn:
//   nguyen {tu, den}            số nguyên            thuc {tu, den, buoc}   số lẻ
//   so-chu {tu, den, buoc}      số viết dạng chữ     chu {tap, khop, yeuCau} chữ (tap để sinh, khop để kiểm chữ gõ tay)
//   chon {tap}                  một trong các giá trị  ds {cua, dai}         danh sách
//   bo {cac}                    bộ                   tu-dien {khoa, gia, dai} dictionary khoá là chữ

/** Dãy số ngẫu nhiên lặp lại được: cùng hạt giống thì cùng dãy (mulberry32). */
export function rng(hat) {
  let a = hat >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const nguyen = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const mot = (r, ds) => ds[Math.floor(r() * ds.length)];
const tron = (x) => Math.round(x * 1e6) / 1e6;
const so = (k, i) => tron(k.tu + i * (k.buoc ?? 1));
const soNac = (k) => Math.round((k.den - k.tu) / (k.buoc ?? 1));

function sinhMot(k, r, moc) {
  switch (k.kieu) {
    case 'nguyen': case 'thuc': case 'so-chu': {
      // Một phần ba số lần nhắm vào mốc viết trong lời giải và hai số kề nó: mốc là chỗ mã hay sai nhất.
      const gan = moc.flatMap((m) => [m - 1, m, m + 1]).filter((m) => m >= k.tu && m <= k.den);
      const v = gan.length && r() < 1 / 3 ? mot(r, gan) : so(k, nguyen(r, 0, soNac(k)));
      return k.kieu === 'so-chu' ? String(v) : v;
    }
    case 'chu': case 'chon': return mot(r, k.tap);
    case 'bo': return k.cac.map((c) => sinhMot(c, r, moc));
    case 'ds': {
      const ra = [];
      for (let n = nguyen(r, ...k.dai); n > 0; n--) ra.push(ra.length && r() < 0.2 ? mot(r, ra) : sinhMot(k.cua, r, moc)); // giá trị lặp
      return ra;
    }
    case 'tu-dien': {
      const con = k.khoa.slice(), ra = {};
      for (let n = nguyen(r, ...k.dai); n > 0 && con.length; n--) ra[con.splice(Math.floor(r() * con.length), 1)[0]] = sinhMot(k.gia, r, moc);
      return ra;
    }
    default: throw new Error('khuôn lạ: ' + k.kieu);
  }
}
/** Một đầu vào ngẫu nhiên hợp lệ của đề. */
export const sinh = (de, r) => de.vao.map((k) => sinhMot(k, r, de.moc ?? []));

/** Độ lớn của một giá trị, để so "đầu vào nào dễ đọc hơn". */
export function coLon(v) {
  if (typeof v === 'number') return Math.abs(v) + (Number.isInteger(v) ? 0 : 0.5) + (v < 0 ? 0.25 : 0);
  if (typeof v === 'string') return /^-?\d{1,4}(\.\d+)?$/.test(v) ? coLon(Number(v)) : v.length; // "84" so như số 84
  if (Array.isArray(v)) return v.reduce((s, x) => s + 3 + coLon(x), 0);
  if (v && typeof v === 'object') return Object.values(v).reduce((s, x) => s + 6 + coLon(x), 0);
  return 0;
}

/** Các giá trị đơn giản hơn `v` một bậc, đơn giản nhất đứng trước. */
function nho(k, v) {
  switch (k.kieu) {
    case 'nguyen': case 'thuc': case 'so-chu': {
      const n = Number(v), buoc = k.buoc ?? 1;
      const day = k.tu <= 0 && k.den >= 0 ? 0 : k.tu; // số đơn giản nhất trong khoảng
      const ds = [day, day + Math.trunc((n - day) / 2 / buoc) * buoc, n - Math.sign(n - day) * buoc, Math.trunc(n)]
        .map(tron).filter((x) => x >= k.tu && x <= k.den && coLon(x) < coLon(n));
      return [...new Set(ds)].map((x) => (k.kieu === 'so-chu' ? String(x) : x));
    }
    case 'chu': case 'chon': { const i = k.tap.indexOf(v); return k.tap.slice(0, i < 0 ? k.tap.length : i); } // tap xếp từ đơn giản
    case 'bo': return k.cac.flatMap((c, i) => nho(c, v[i]).map((x) => v.with(i, x)));
    case 'ds': return [
      ...(v.length > k.dai[0] ? v.map((_, i) => v.toSpliced(i, 1)) : []),
      ...v.flatMap((x, i) => nho(k.cua, x).map((y) => v.with(i, y))),
    ];
    case 'tu-dien': {
      const ks = Object.keys(v);
      return [
        ...(ks.length > k.dai[0] ? ks.map((x) => Object.fromEntries(Object.entries(v).filter(([y]) => y !== x))) : []),
        ...ks.flatMap((x) => nho(k.gia, v[x]).map((y) => ({ ...v, [x]: y }))),
      ];
    }
    default: return [];
  }
}

/**
 * Thu nhỏ `args` mà vẫn làm mã sai. `sai(ds)` nhận nhiều đầu vào, trả mảng đúng/sai cùng thứ tự (hỏi theo lô vì mỗi lượt là
 * một chuyến sang worker).
 */
export async function thuNho(de, args, sai, tranVong = 40) {
  for (let v = 0; v < tranVong; v++) {
    const ds = de.vao.flatMap((k, i) => nho(k, args[i]).map((x) => args.with(i, x)));
    if (!ds.length) break;
    const kq = await sai(ds);
    let tot = null;
    kq.forEach((s, i) => { if (s && (!tot || coLon(ds[i]) < coLon(tot))) tot = ds[i]; });
    if (!tot || coLon(tot) >= coLon(args)) break;
    args = tot;
  }
  return args;
}

/**
 * Tìm đầu vào nhỏ nhất làm mã sai, hoặc null. Thử các đầu vào đã biết trước (bài thử của đề), rồi tới ngẫu nhiên; lấy cái
 * nhỏ nhất trong số làm sai và thu nhỏ tiếp.
 */
export async function timNhoNhat(de, biet, sai, { hat = 1, soLuong = 200 } = {}) {
  const r = rng(hat);
  const ds = [...biet, ...Array.from({ length: soLuong }, () => sinh(de, r))];
  const kq = await sai(ds);
  const hong = ds.filter((_, i) => kq[i]).sort((a, b) => coLon(a) - coLon(b));
  return hong.length ? thuNho(de, hong[0], sai) : null;
}

/* ---------- so kết quả ---------- */
/** Hai kết quả có như nhau không. Số so gần đúng (0.1 + 0.2 không phải lỗi của người học); đúng/sai không lẫn với 1/0. */
export function khop(a, b) {
  // 10**400 qua JSON thành vô cực, mà |vô cực - 5| <= vô cực thì đúng: không chặn là một dòng qua được mọi đề số
  if (typeof a === 'number' && typeof b === 'number') return a === b || (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)));
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return a === b;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => Object.hasOwn(b, k) && khop(a[k], b[k]));
}
/** Kết quả gọn để lưu và so: giá trị JSON, hoặc "!TênLỗi". `bo` là đầu vào harness bỏ qua vì mã đã chạy mãi ở năm đầu vào trước. */
export const gon = (k) => (k.json === undefined ? `!${(k.loi ?? 'KhongDung').split(':')[0]}` : JSON.parse(k.json));
/** So hai kết quả của _soi: cùng ném lỗi thì coi là như nhau. */
export const nhuNhau = (x, y) => (x.json === undefined || y.json === undefined ? x.json === y.json : khop(JSON.parse(x.json), JSON.parse(y.json)));

/* ---------- viết và đọc giá trị Python ---------- */
/** Viết một giá trị theo cách Python viết: True, "chữ", [1, 2], ("An", 3). */
export function hienPy(v, k) {
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (v === null || v === undefined) return 'None';
  if (typeof v === 'number') return k?.kieu === 'thuc' && Number.isInteger(v) ? v.toFixed(1) : String(v);
  if (typeof v === 'string') return JSON.stringify(v);
  if (Array.isArray(v)) {
    const bo = k?.kieu === 'bo';
    const s = v.map((x, i) => hienPy(x, bo ? k.cac[i] : k?.cua)).join(', ');
    return bo ? `(${s})` : `[${s}]`;
  }
  return `{${Object.entries(v).map(([a, b]) => `${JSON.stringify(a)}: ${hienPy(b, k?.gia)}`).join(', ')}}`;
}

/** Đọc một giá trị Python người chơi gõ tay (số, chữ, True/False/None, danh sách, bộ, dictionary). Sai thì ném lỗi. */
export function docPy(chu) {
  let i = 0;
  const loi = () => { throw new Error('Chưa đọc được giá trị này. Viết như trong Python, ví dụ [3, 5] hoặc "trà".'); };
  const cach = () => { while (/\s/.test(chu[i] ?? '')) i++; };
  const an = (c) => { cach(); if (chu[i] !== c) loi(); i++; };
  const day = (het, doc) => {
    const ra = [];
    for (cach(); chu[i] !== het; cach()) { ra.push(doc()); cach(); if (chu[i] === ',') i++; else if (chu[i] !== het) loi(); }
    i++;
    return ra;
  };
  const gt = () => {
    cach();
    const c = chu[i];
    if (c === '[' || c === '(') { i++; return day(c === '[' ? ']' : ')', gt); }
    if (c === '{') { i++; return Object.fromEntries(day('}', () => { const k = gt(); if (typeof k !== 'string') loi(); an(':'); return [k, gt()]; })); }
    // Bàn phím điện thoại hay tự đổi nháy thẳng thành nháy cong
    const dong = { '"': '"', "'": "'", '“': '”', '‘': '’', '”': '”', '’': '’' }[c];
    if (dong) {
      const z = chu.indexOf(dong, i + 1);
      if (z < 0) loi();
      const s = chu.slice(i + 1, z);
      i = z + 1;
      return s;
    }
    const m = /^(True|False|None|[-+]?\d+(?:\.\d+)?)(?![\w.])/.exec(chu.slice(i));
    if (!m) loi();
    i += m[0].length;
    return { True: true, False: false, None: null }[m[1]] ?? (m[1] === 'None' ? null : Number(m[1]));
  };
  const v = gt();
  cach();
  if (i !== chu.length) loi();
  return v;
}

const khoang = (k) => `từ ${k.tu} tới ${k.den}`;
/** Giá trị có đúng khuôn không: null là đúng, còn lại là câu nói cho người chơi. */
export function saiKhuon(k, v) {
  const ten = k.ten ? `\`${k.ten}\`` : 'Mỗi phần tử';
  switch (k.kieu) {
    case 'nguyen': return Number.isInteger(v) && v >= k.tu && v <= k.den ? null : `${ten} phải là số nguyên ${khoang(k)}.`;
    case 'thuc': return typeof v === 'number' && v >= k.tu && v <= k.den ? null : `${ten} phải là số ${khoang(k)}.`;
    case 'so-chu': {
      const n = Number(v), nguyenThoi = Number.isInteger(k.buoc ?? 1);
      return typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v) && n >= k.tu && n <= k.den && (!nguyenThoi || Number.isInteger(n))
        ? null : `${ten} phải là ${nguyenThoi ? 'số nguyên' : 'số'} ${khoang(k)}.`;
    }
    case 'chu': if (typeof v !== 'string') return `${ten} phải là chuỗi, đặt trong dấu nháy, ví dụ "An".`;
      return typeof v === 'string' && (k.khop ? new RegExp(k.khop, 'u').test(v) : v.length > 0) ? null : `${ten} ${k.yeuCau ?? 'không được để trống'}.`;
    case 'chon': return k.tap.includes(v) ? null : `${ten} phải là một trong: ${k.tap.map((x) => hienPy(x)).join(', ')}.`;
    case 'bo': return Array.isArray(v) && v.length === k.cac.length ? k.cac.map((c, i) => saiKhuon(c, v[i])).find(Boolean) ?? null : `${ten} phải là bộ (tuple) gồm ${k.cac.length} giá trị.`;
    case 'ds':
      if (!Array.isArray(v)) return `${ten} phải là danh sách, viết trong ngoặc vuông.`;
      if (v.length < k.dai[0] || v.length > k.dai[1]) return `${ten} phải có từ ${k.dai[0]} tới ${k.dai[1]} phần tử.`;
      return v.map((x) => saiKhuon(k.cua, x)).find(Boolean) ?? null;
    case 'tu-dien':
      if (!v || typeof v !== 'object' || Array.isArray(v)) return `${ten} phải là dictionary, viết trong ngoặc nhọn.`;
      return Object.values(v).map((x) => saiKhuon(k.gia, x)).find(Boolean) ?? null;
    default: return 'Khuôn lạ.';
  }
}
