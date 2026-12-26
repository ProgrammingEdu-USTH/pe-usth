import { DU_AN_NAM_BUOC, TIEU_CHI, canhDuoc, type TieuChi } from './nam-buoc.ts';
import type { TienDo5, Viec } from './nam-buoc-tien-do.ts';

export type KetQuaKiem = 'dat' | 'dat-co-tro-giup' | 'chua-dat';
export type MucKiem = { tieuChi: TieuChi; viec: string; ketQua: KetQuaKiem };
export type HoSoDuAn = {
  loai: 'pe-ho-so-du-an';
  v: 1;
  duAn: { id: string; ten: string; phienBan: number };
  luc: string;
  baiNop: {
    steps: { problem: string; plan: string; aiUse: string; verification: string };
    answer: string;
    code: string;
    aiUsed: boolean;
  };
  mayKiem: MucKiem[];
};

export const NOI_CHON = {
  mo: 'Nên mở thêm giờ cả bảy đêm.',
  khong: 'Không nên mở thêm giờ đêm nào.',
  'cuoi-tuan': 'Chỉ nên mở thêm giờ từ thứ Sáu tới Chủ nhật.',
} as const;
export const NOI_KET_QUA: Record<KetQuaKiem, string> = { dat: 'Đạt', 'dat-co-tro-giup': 'Đạt, có dùng trợ giúp', 'chua-dat': 'Chưa đạt' };

const ket = (v: Viec): KetQuaKiem => (v.xong ? (v.giup ? 'dat-co-tro-giup' : 'dat') : 'chua-dat');
const sau = (v: Viec) => (v.truot ? `, sau ${v.truot} lần chưa đúng` : '');

export function mayKiem(t: TienDo5): MucKiem[] {
  const canh = new Set(t.ca.flatMap(canhDuoc)).size;
  return [
    { tieuChi: 'hieu', viec: `Tự tính tay lãi của một đêm${sau(t.viec['tinh-tay'])}`, ketQua: ket(t.viec['tinh-tay']) },
    { tieuChi: 'ke-hoach', viec: `Đặt ${t.ca.length} ca thử có đáp số tự tính, trước khi có mã; các ca này làm lộ ${canh} kiểu tính sai`, ketQua: t.ca.length ? 'dat' : 'chua-dat' },
    { tieuChi: 'san-pham', viec: `Mã cho kết quả đúng ở mọi đầu vào máy đã thử${sau(t.viec.kiem)}`, ketQua: ket(t.viec.kiem) },
    { tieuChi: 'kiem-chung', viec: 'Mã trợ lý đưa bị sai; mã nộp khớp với mọi ca thử tự đặt', ketQua: ket(t.viec.kiem) },
    { tieuChi: 'trach-nhiem', viec: `Tính lại con số khi bỏ đêm không có khách${sau(t.viec['dem-vang'])}`, ketQua: ket(t.viec['dem-vang']) },
    { tieuChi: 'trach-nhiem', viec: `Tự sửa mã theo yêu cầu mới, không có gợi ý${sau(t.viec.doi)}`, ketQua: ket(t.viec.doi) },
  ];
}

export function taoHoSo(t: TienDo5, luc: Date): HoSoDuAn {
  const { problem, plan, aiUse, verification, answer } = t.chu;
  return {
    loai: 'pe-ho-so-du-an',
    v: 1,
    duAn: { id: DU_AN_NAM_BUOC.id, ten: DU_AN_NAM_BUOC.ten, phienBan: DU_AN_NAM_BUOC.phienBan },
    luc: luc.toISOString(),
    baiNop: {
      steps: { problem: problem.trim(), plan: plan.trim(), aiUse: aiUse.trim(), verification: verification.trim() },
      answer: [t.chon && NOI_CHON[t.chon], answer.trim()].filter(Boolean).join('\n\n'),
      code: [t.code, t.viec.doi.xong ? t.codeDoi : null].filter(Boolean).map((m) => m!.trim()).join('\n\n\n'),
      aiUsed: t.aiThat === true,
    },
    mayKiem: mayKiem(t),
  };
}

export const tenTep = (luc: Date) => `ho-so-du-an-${DU_AN_NAM_BUOC.id}-${luc.toISOString().slice(0, 10)}.json`;
export const tieuChi = (id: TieuChi) => TIEU_CHI.find((c) => c.id === id)!;
