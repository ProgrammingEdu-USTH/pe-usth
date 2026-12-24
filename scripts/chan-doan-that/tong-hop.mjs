// Từ kết quả từng bài ra bảng. Hàm thuần, không chạy Python: test kiểm được bằng vài dòng số viết tay.
const tiLe = (k, n) => (n ? k / n : null);
/** Khoảng tin cậy Wilson 95%. */
export function wilson(k, n, z = 1.96) {
  if (!n) return [null, null];
  const p = k / n, d = 1 + (z * z) / n, c = p + (z * z) / (2 * n), h = z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n);
  return [(c - h) / d, (c + h) / d];
}
const giua = (ds) => { const s = ds.filter((x) => x != null).sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
const phan = (ds, q) => { const s = ds.filter((x) => x != null).sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : null; };

/**
 * Trúng: trung bình, trên các bài mà cách này có chỉ dòng VÀ biết người đó đã sửa dòng nào, phần dòng nó chỉ là dòng đã sửa.
 * `bua` là số ấy nếu chỉ bừa một dòng trên đúng những bài đó.
 */
export function trung(bai, dong) {
  const co = bai.filter((x) => dong(x)?.length && x.dongSua);
  const cong = (f) => co.reduce((s, x) => s + f(x), 0);
  return {
    soBai: co.length,
    trung: tiLe(cong((x) => dong(x).filter((d) => x.dongSua.includes(d)).length / dong(x).length), co.length),
    bua: tiLe(cong((x) => x.dongSua.length / x.soDong), co.length),
    soDongChi: giua(co.map((x) => dong(x).length)),
  };
}

export function tongHop(bai, chuanBi) {
  const sai = bai.filter((x) => x.loai === 'sai'), n = sai.length;
  const dem = (f) => sai.filter(f).length;
  const kieu = dem((x) => x.kieu === 'noi-kieu'), dong = dem((x) => x.kieu === 'chi-dong');
  return {
    chuanBi, soBaiSai: n, soDe: new Set(sai.map((x) => x.de)).size,
    khongTinh: Object.fromEntries([...new Set(bai.map((x) => x.loai))].filter((l) => l !== 'sai').sort().map((l) => [l, bai.filter((x) => x.loai === l).length])),
    viDu: { co: dem((x) => x.ca), lonPE: giua(sai.map((x) => x.lonPE)), lonThu: giua(sai.map((x) => x.lonThu)), nhoHon: dem((x) => x.lonThu != null && x.lonPE < x.lonThu), lotBaiThu: dem((x) => x.lonThu == null) },
    goiTen: { kieu, dong, tong: kieu + dong, khoang: wilson(kieu + dong, n), hoacLoi: dem((x) => x.kieu || x.loiCoDong) },
    pe: trung(sai, (x) => x.dong), python: { co: dem((x) => x.dongPython?.length), ...trung(sai, (x) => x.dongPython) }, ban: { co: dem((x) => x.dongBan?.length), ...trung(sai, (x) => x.dongBan) },
    ms: { cham: giua(sai.map((x) => x.msCham)), sua: giua(sai.map((x) => x.msSua)), sua95: phan(sai.map((x) => x.msSua), 0.95), qua: dem((x) => x.suaLoi) },
    tungDe: Object.fromEntries([...new Set(sai.map((x) => x.de))].sort().map((d) => { const s = sai.filter((x) => x.de === d); return [d, [s.length, s.filter((x) => x.kieu).length]]; })),
  };
}

/**
 * Hai lượt đo khác nhau chỗ nào. Bước sửa thử có hạn 1,5 giây như trên trang nên máy chậm hơn tìm được ít dòng hơn: các số phụ
 * thuộc hạn đó được lệch tối đa 1% số bài, số còn lại phải khớp.
 */
export function lechMoc(moi, cu) {
  const n = cu.soBaiSai, ra = [];
  const so = (ten, a, b, cho = 0) => { if (Math.abs(a - b) > cho) ra.push(`${ten} ${b} → ${a}`); };
  so('số bài sai', moi.soBaiSai, n);
  so('có ví dụ', moi.viDu.co, cu.viDu.co);
  so('nói kiểu sai', moi.goiTen.kieu, cu.goiTen.kieu);
  so('chỉ được dòng', moi.goiTen.dong, cu.goiTen.dong, n / 100);
  so('trúng chỗ đã sửa', moi.pe.trung, cu.pe.trung, 0.02);
  so('lỗi Python', moi.python.co, cu.python.co);
  so('bài đúng gần nhất', moi.ban.trung, cu.ban.trung, 1e-9);
  return ra;
}

const pt = (x) => (x == null ? 'không có' : `${(100 * x).toFixed(1).replace('.', ',')}%`);
const con = (k, n) => `${k}/${n} = ${pt(tiLe(k, n))}`;
export function bangMd(k) {
  const n = k.soBaiSai, trungCua = (t) => (t.soBai ? `${pt(t.trung)} (chỉ bừa: ${pt(t.bua)}; ${t.soBai} bài)` : 'không chỉ dòng');
  return `<!-- Sinh bằng: node scripts/chan-doan-that/do.mjs. Đừng sửa tay. -->
# Chẩn đoán lỗi trên ${n} bài sai thật

Bài của sinh viên năm đầu một trường ở Mỹ (ProgFeed, CC BY 4.0), ${k.soDe} đề. **Không phải người học PE.** Định nghĩa: [DAC-TA.md](../DAC-TA.md).

| Cách | Đưa ra một đầu vào làm mã sai | Nói được kiểu sai hoặc chỉ được dòng | Dòng chỉ ra trúng chỗ chính người đó đã sửa | Cần gì |
|---|---|---|---|---|
| **PE, Đấu trường** | ${con(k.viDu.co, n)} | ${con(k.goiTen.tong, n)} | ${trungCua(k.pe)} | lời giải mẫu |
| Thông báo lỗi của Python | không | ${con(k.python.co, n)} | ${trungCua(k.python)} | không cần gì |
| Chấm đúng/sai với bài thử cố định (kiểu Gradescope) | ${con(n - k.viDu.lotBaiThu, n)} | không | không chỉ dòng | bài thử |
| So với bài đúng gần nhất của người khác (phỏng theo Refactory, CLARA) | không | ${con(k.ban.co, n)} | ${trungCua(k.ban)} | nhiều bài đúng của cùng đề |

- **Gọi được tên:** ${con(k.goiTen.tong, n)}, khoảng tin cậy 95% từ ${pt(k.goiTen.khoang[0])} tới ${pt(k.goiTen.khoang[1])}. Trong đó ${k.goiTen.kieu} bài nói được kiểu sai, ${k.goiTen.dong} bài chỉ được dòng.
  Các bài còn lại máy nói "chưa chắc" và chỉ đưa ví dụ.
  Tính cả lỗi Python kèm số dòng mà trang in ngay dưới ví dụ thì có ${con(k.goiTen.hoacLoi, n)} bài.
- **Ví dụ của PE nhỏ hơn** đầu vào làm sai đầu tiên của bài thử cố định ở ${con(k.viDu.nhoHon, n - k.viDu.lotBaiThu)} bài (độ lớn giữa ${k.viDu.lonPE} so với ${k.viDu.lonThu}).
- **Số dòng phải đọc:** giữa là ${k.pe.soDongChi} dòng với PE, ${k.ban.soDongChi} dòng với cách so bài gần nhất.
- **Chỗ PE thua:** cách so với bài đúng gần nhất có câu trả lời cho nhiều bài hơn hẳn. Đổi lại nó cần sẵn bài đúng của người khác.
- **Thời gian giữa** trên máy đo: ${Math.round(k.ms.cham)} ms để chấm và tìm ví dụ, ${Math.round(k.ms.sua)} ms để tìm dòng (95% dưới ${Math.round(k.ms.sua95)} ms).
- Không tính vào bảng: ${k.chuanBi.khongDocDuoc} lượt nộp sai cú pháp; ${Object.entries(k.khongTinh).map(([l, s]) => `${s} bài ${{ dat: 'chạy lại thì khớp lời giải mẫu', 'khong-chay': 'dùng thứ Đấu trường không cho', LAU: 'chạy quá lâu' }[l] ?? l}`).join('; ') || 'không có gì khác'}.
- Chưa so với trợ lý AI kiểu ChatGPT.

| Đề | Bài sai | Gọi được tên |
|---|---|---|
${Object.entries(k.tungDe).map(([d, [a, b]]) => `| ${d} | ${a} | ${b} |`).join('\n')}
`;
}
