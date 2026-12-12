/**
 * Sao SINH THEO QUY TẮC, không phải danh mục sao thật (giấy phép danh mục chưa kiểm). Hai loại:
 * · sao của khoá: mỗi học phần một sao sáng (cấp theo số bài), quanh nó đúng bằng số bài sao mờ. Số bài do nơi gọi đưa
 *   vào từ giáo trình thật, nên thêm bài là trời tự đổi;
 * · sao nền: mỗi cấp sao nhiều gấp ~3 như trời thật, sao mờ dồn về mặt phẳng Ngân Hà.
 * Có hạt cố định: bản sống, ảnh nung và chấm lấp lánh của lớp ảnh là cùng những ngôi sao.
 */
import { NGAN_C, NGAN_E, NGAN_N, VUNG, choHocPhan, chuan, coSo, cong, hat, lechGoc, nhan, type V3 } from './khong-gian.ts';
import { mauSao } from './mau-sao.ts';

/** Số bài từng học phần, theo mã khoá (cùng mã với `VUNG`). Khoá không có số thì không có sao riêng. */
export type SoBai = Readonly<Record<string, readonly number[]>>;

/** Hướng (3), màu (3), cấp sao (1), hạt lấp lánh (1). */
export const FLOAT_MOI_SAO = 8;

/** Phân bố nhiệt độ: sao sáng phần đông là sao nóng vì chúng sáng thật; sao mờ nhiều sao lạnh. */
function nhietNgauNhien(r: () => number, capSao: number): number {
  const u = r();
  const sang = Math.min(1, Math.max(0, (5.5 - capSao) / 6));
  if (u < 0.06 + 0.14 * sang) return 11000 + r() * 16000;
  if (u < 0.26 + 0.16 * sang) return 7600 + r() * 2400;
  if (u < 0.46 + 0.1 * sang) return 6000 + r() * 1500;
  if (u < 0.66) return 5200 + r() * 800;
  if (u < 0.9) return 3900 + r() * 1300;
  return 3000 + r() * 800;
}
const chuong = (r: () => number) => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());

/**
 * Sao của khoá có ngay; sao nền sinh THEO MẺ qua nhiều khung (42 000 sao một lượt là một long task 100 ms, đo 08/12),
 * lúc ấy "thích nghi bóng tối" còn đang che sao mờ.
 */
export function boSinhSao(soNen: number, magMax: number, soBai: SoBai) {
  const r = hat(1234);
  const pha = hat(99);
  const soKhoa = VUNG.reduce((s, v) => s + (soBai[v.ma] ?? []).reduce((a, n) => a + 1 + n, 0), 0);
  const du = new Float32Array((soNen + soKhoa) * FLOAT_MOI_SAO);
  let viet = 0;
  const them = (d: V3, capSao: number, kelvin: number, baoHoa?: number) => {
    const mau = mauSao(kelvin, capSao, baoHoa);
    du.set([d[0], d[1], d[2], mau[0], mau[1], mau[2], capSao, pha()], viet * FLOAT_MOI_SAO);
    viet += 1;
  };
  for (const v of VUNG) {
    const coSoVung = coSo(v.tam);
    const hocPhan = soBai[v.ma] ?? [];
    choHocPhan(v.hinh, hocPhan.length).forEach(([x, y], i) => {
      const bai = hocPhan[i];
      const tam = lechGoc(v.tam, coSoVung, x, y);
      them(tam, 2.6 - 1.25 * Math.log10(Math.max(1, bai)), v.nhiet * (0.92 + r() * 0.16), 0.62);
      const banKinh = 0.45 + 0.11 * Math.sqrt(bai);
      for (let j = 0; j < bai; j += 1) {
        const goc = r() * 2 * Math.PI;
        const xa = banKinh * Math.sqrt(r());
        them(lechGoc(tam, coSoVung, Math.cos(goc) * xa, Math.sin(goc) * xa), 5.3 + r() * 1.5, v.nhiet * (0.8 + r() * 0.4), 0.45);
      }
    });
  }
  let nen = 0;
  return {
    du,
    tong: soNen + soKhoa,
    /** Số sao đã sinh, tính cả sao của khoá. */
    get viet() {
      return viet;
    },
    /** Sinh thêm tối đa `n` sao nền; true khi đủ. */
    buoc(n: number): boolean {
      for (const het = Math.min(soNen, nen + n); nen < het; nen += 1) {
        // N(sáng hơn m) ∝ 10^(0,48 m) → m = magMax + log10(u) / 0,48.
        const capSao = Math.max(-1.3, magMax + Math.log10(Math.max(1e-6, r())) / 0.48);
        let d: V3;
        // Chính sao mờ dồn về mặt phẳng làm dải Ngân Hà "lấm tấm" thay vì một vệt khói.
        if (r() < 0.8 * Math.min(1, Math.max(0, (capSao - 2.5) / 4.5))) {
          const l = chuong(r) * 1.25 + (r() < 0.3 ? 0 : (r() - 0.5) * 5.5);
          const b = chuong(r) * (0.05 + 0.05 * r());
          d = chuan(cong(cong(nhan(NGAN_C, Math.cos(l) * Math.cos(b)), nhan(NGAN_E, Math.sin(l) * Math.cos(b))), nhan(NGAN_N, Math.sin(b))));
        } else {
          const z = r() * 2 - 1;
          const a = r() * 2 * Math.PI;
          const s = Math.sqrt(1 - z * z);
          d = [Math.cos(a) * s, z, Math.sin(a) * s];
        }
        them(d, capSao, nhietNgauNhien(r, capSao));
      }
      return nen >= soNen;
    },
  };
}
