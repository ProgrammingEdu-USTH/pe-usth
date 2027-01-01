export const DEM = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;
export type Dem = (typeof DEM)[number];
export const TEN_DEM: Record<Dem, string> = { T2: 'Thứ Hai', T3: 'Thứ Ba', T4: 'Thứ Tư', T5: 'Thứ Năm', T6: 'Thứ Sáu', T7: 'Thứ Bảy', CN: 'Chủ nhật' };
export const CUOI_TUAN: readonly Dem[] = ['T6', 'T7', 'CN'];

export type HoaDon = { dem: Dem; gio: number; tien: number; von: number; huy: boolean };

export const BAY = ['huy', 'von', 'gio', 'dem', 'chi', 'khong-chi'] as const;
export type Bay = (typeof BAY)[number];

export const TEN_BAY: Record<Bay, string> = {
  huy: 'tính cả đơn khách đã huỷ',
  von: 'chưa trừ tiền nguyên liệu',
  gio: 'tính cả đơn trước 22:00',
  dem: 'bỏ qua đêm không có khách khi chia trung bình',
  chi: 'chỉ trừ chi phí của một đêm cho cả đợt',
  'khong-chi': 'chưa trừ chi phí mở thêm giờ',
};

export const MO_THEM = 2200;
export const CHI_PHI = 90;
export const NGUONG = 50;

const hd = (dem: Dem, gio: number, tien: number, von: number, huy = false): HoaDon => ({ dem, gio, tien, von, huy });

export const SO_BAN: readonly HoaDon[] = [
  hd('T2', 2140, 55, 20), hd('T2', 2205, 60, 20), hd('T2', 2230, 90, 30, true),
  hd('T3', 2200, 75, 25), hd('T3', 2210, 45, 15),
  hd('T5', 2215, 135, 45),
  hd('T6', 2150, 80, 25), hd('T6', 2205, 120, 40), hd('T6', 2235, 150, 50),
  hd('T7', 2200, 90, 30), hd('T7', 2220, 195, 65), hd('T7', 2240, 120, 40, true),
  hd('CN', 2210, 165, 55), hd('CN', 2230, 90, 30), hd('CN', 2250, 135, 45),
];

export const gioChu = (gio: number) => `${Math.floor(gio / 100)}:${String(gio % 100).padStart(2, '0')}`;

export function laiMoiDem(hoaDon: readonly HoaDon[], soDem: number, chiPhi: number, sai: ReadonlySet<Bay> = new Set()): number {
  const tong = hoaDon
    .filter((h) => (sai.has('huy') || !h.huy) && (sai.has('gio') || h.gio >= MO_THEM))
    .reduce((t, h) => t + h.tien - (sai.has('von') ? 0 : h.von), 0);
  const chia = sai.has('dem') ? new Set(hoaDon.map((h) => h.dem)).size : soDem;
  if (sai.has('khong-chi')) return tong / chia;
  return sai.has('chi') ? (tong - chiPhi) / chia : tong / chia - chiPhi;
}

export const bang = (a: number, b: number) => Math.abs(a - b) < 0.06;

export function doanSai(hoaDon: readonly HoaDon[], soDem: number, chiPhi: number, tra: number): Bay[] | null {
  const dung = laiMoiDem(hoaDon, soDem, chiPhi);
  if (bang(dung, tra)) return [];
  const co = BAY.filter((b) => !bang(laiMoiDem(hoaDon, soDem, chiPhi, new Set([b])), dung) || b === 'huy' || b === 'gio');
  const nhom: Bay[][] = [];
  for (let m = 1; m < 1 << co.length; m++) nhom.push(co.filter((_, i) => m & (1 << i)));
  const khop = nhom.filter((g) => !(g.includes('chi') && g.includes('khong-chi')) && bang(laiMoiDem(hoaDon, soDem, chiPhi, new Set(g)), tra));
  const it = Math.min(...khop.map((g) => g.length));
  const nhat = khop.filter((g) => g.length === it);
  return it <= 2 && nhat.length === 1 ? nhat[0] : null;
}

export const LUAT = ['huy', 'von', 'gio', 'dem', 'chi'] as const;
export type Luat = (typeof LUAT)[number];
export const THUA = ['dep', 'meo'] as const;
export type CauDan = Luat | (typeof THUA)[number];

export const CAU_DAN: readonly { id: CauDan; cau: string }[] = [
  { id: 'dep', cau: 'Viết cho thật chuyên nghiệp.' },
  { id: 'gio', cau: 'Chỉ tính đơn từ 22:00 trở đi. Trong sổ, 22:00 ghi là 2200.' },
  { id: 'huy', cau: 'Đơn khách đã huỷ (`huy` là `True`) thì không tính.' },
  { id: 'meo', cau: 'Quán sơn màu xanh và có một con mèo.' },
  { id: 'von', cau: 'Lãi của một đơn là `tien` trừ `von` (tiền nguyên liệu).' },
  { id: 'chi', cau: 'Mỗi đêm mở thêm tốn `chi_phi`, phải trừ cho từng đêm.' },
  { id: 'dem', cau: 'Chia cho `so_dem`, là số đêm mở cửa, kể cả đêm không có khách.' },
];

export const HAM = 'lai_moi_dem';
export const HAM_DOI = 'lai_cuoi_tuan';

export const loiGiao = (dan: readonly CauDan[]) =>
  [
    `Viết hàm Python ${HAM}(hoa_don, so_dem, chi_phi), trả về tiền lãi trung bình mỗi đêm khi quán mở thêm giờ.`,
    'hoa_don là một danh sách. Mỗi đơn là một dict có dem, gio, tien, von, huy.',
    ...CAU_DAN.filter((c) => dan.includes(c.id)).map((c) => `- ${c.cau.replace(/`/g, '')}`),
  ].join('\n');

export function maNhanh(dan: readonly CauDan[]): string {
  const noi = new Set(dan);
  return [
    `def ${HAM}(hoa_don, so_dem, chi_phi):`,
    '    tong = 0',
    '    for h in hoa_don:',
    ...(noi.has('huy') ? ['        if h["huy"]:', '            continue'] : []),
    ...(noi.has('gio') ? [`        if h["gio"] < ${MO_THEM}:`, '            continue'] : []),
    `        tong = tong + h["tien"]${noi.has('von') ? ' - h["von"]' : ''}`,
    ...(noi.has('dem') ? [] : ['    so_dem = len({h["dem"] for h in hoa_don})']),
    '    return (tong - chi_phi) / so_dem',
  ].join('\n');
}

export const bayCuaNhanh = (dan: readonly CauDan[]): Set<Bay> => new Set<Bay>(['chi', ...LUAT.filter((l) => l !== 'chi' && !dan.includes(l))]);

export const MA_DUNG = `def ${HAM}(hoa_don, so_dem, chi_phi):
    tong = 0
    for h in hoa_don:
        if h["huy"]:
            continue
        if h["gio"] < ${MO_THEM}:
            continue
        tong = tong + h["tien"] - h["von"]
    return tong / so_dem - chi_phi`;

export const maDoi = (ma: string) => ma.replace(new RegExp(`\\b${HAM}\\b`, 'g'), HAM_DOI);

export const KHO_CA: readonly HoaDon[] = [
  hd('T2', 2205, 100, 40), hd('T2', 2200, 50, 20), hd('T3', 2140, 60, 20), hd('T3', 2230, 80, 30, true), hd('T3', 2215, 90, 30),
];
export const CHI_CA = 30;
export const DEM_CA = [1, 2, 3] as const;
export const IT_NHAT_CA = 2;
export const TOI_DA_CA = 6;

export type Ca = { don: number[]; soDem: number; can: number };

export const donCua = (don: readonly number[]): HoaDon[] => don.map((i) => KHO_CA[i]);
export const demItNhat = (don: readonly number[]) => Math.max(1, new Set(donCua(don).map((h) => h.dem)).size);
export const canhDuoc = (c: Pick<Ca, 'don' | 'soDem'>): Bay[] => {
  const don = donCua(c.don);
  const dung = laiMoiDem(don, c.soDem, CHI_CA);
  return BAY.filter((b) => !bang(laiMoiDem(don, c.soDem, CHI_CA, new Set([b])), dung));
};

export const lamTron = (x: number) => Math.round(x * 10) / 10;
export const soChu = (x: number) => String(Math.abs(lamTron(x))).replace('.', ',');
export const laiChu = (x: number) => (lamTron(x) === 0 ? 'hoà vốn' : `${x < 0 ? 'lỗ' : 'lãi'} ${soChu(x)} nghìn`);

export const DU_AN_NAM_BUOC = {
  id: 'mo-them-mot-gio',
  ten: 'Quán có nên mở thêm một giờ?',
  phienBan: 1,
  phut: 40,
  sanPham: 'Một lời khuyên có số liệu, kèm mã bạn đã tự kiểm và sửa sau khi giao cho AI',
  can: ['PY09', 'PY12', 'PY14', 'PY16'],
  luyen: ['PY14', 'PY09'],
} as const;

export const TEN_BUOC_5 = ['Hiểu', 'Lập kế hoạch', 'Làm cùng AI', 'Kiểm chứng', 'Làm chủ'] as const;

export const TIEU_CHI = [
  { id: 'hieu', ten: 'Hiểu vấn đề', moTa: 'Nêu đúng câu hỏi cần trả lời và giới hạn của dữ liệu' },
  { id: 'ke-hoach', ten: 'Kế hoạch', moTa: 'Các bước hợp lý, làm được và dẫn tới câu trả lời' },
  { id: 'san-pham', ten: 'Chất lượng sản phẩm', moTa: 'Kết quả đúng, mã và cách trình bày dễ theo dõi' },
  { id: 'kiem-chung', ten: 'Kiểm chứng', moTa: 'Có phép kiểm độc lập, chỉ ra được chỗ AI hoặc mình làm sai' },
  { id: 'trach-nhiem', ten: 'Giải thích và trách nhiệm', moTa: 'Đề xuất bám số liệu, nói rõ đã dùng AI thế nào và khi nào kết luận có thể sai' },
] as const;
export type TieuChi = (typeof TIEU_CHI)[number]['id'];
