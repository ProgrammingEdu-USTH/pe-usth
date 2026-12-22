/**
 * Boong quan sát SỐNG: vòng vẽ, kéo để nhìn quanh, lăn chuột để ghé lại gần, và chuyến bay tới từng khoá. Chỉ chạy ở màn
 * rộng, máy vẽ nổi và người dùng không xin giảm chuyển động (`troi/bac.ts`, quyết định D7); chỗ khác dùng ảnh toàn cảnh
 * chụp từ chính bộ vẽ này.
 */
import { boDieuToc, boNhipVe } from '../nhip.ts';
import type { BacVe } from '../troi/bac.ts';
import { cong, nhan as nhanV, type V3 } from '../troi/khong-gian.ts';
import { GIOI_HAN, HUONG_DAU, MOC, chieu, giuaHai, heTruc, mayBoong, mayMoc, muot, type MayQuay } from './dia-ly.ts';
import { MUC, taoBoVe, type TrangThai } from './ve.ts';

export type TuyChon = {
  bac: BacVe;
  /** Tâm hình dời khỏi giữa khung bao nhiêu (-1..1): cột chữ che mất một phần bên phải. */
  lech: () => [number, number];
  /** Sau mỗi khung: nơi gọi đặt lại nhãn. `quay` là góc đã quay so với lúc đầu (độ), cho lớp tiền cảnh. */
  onKhung: (quay: { ngang: number; doc: number; /** 0 = đứng ở boong, 1 = đã rời boong. */ rut: number }) => void;
  /** Khung đủ đẹp đầu tiên đã lên. */
  onSan: () => void;
  onToi: () => void;
  onHong: () => void;
  onChonKhoa: (k: number) => void;
  onChonChang: (i: number) => void;
};

export type CanhBoong = {
  /** Bay tới khoá thứ `k`, hoặc về boong (null). */
  toi: (k: number | null, ms: number) => void;
  ketThucBay: () => void;
  nhin: (ngang: number, doc: number) => void;
  phong: (he: number) => void;
  tro: (vat: string | null) => void;
  tienDo: (xong: TrangThai['xong']) => void;
  tinh: (co: boolean) => void;
  /** Theo điểm ảnh CSS: mép trên nhãn của một khoá (`k:2`), hay TÂM con số của một chặng trong khoá đang ghé (`c:4`). */
  chieu: (vat: string) => { x: number; y: number; hien: boolean };
  huy: () => void;
};

const kep = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export async function taoCanh(khung: HTMLElement, bai: readonly (readonly number[])[], op: TuyChon): Promise<CanhBoong | null> {
  const canvas = document.createElement('canvas');
  khung.appendChild(canvas);
  let song = true;
  const hong = () => {
    if (song) op.onHong();
  };
  const muc = MUC[op.bac];
  const ve = await taoBoVe(canvas, bai, muc, hong);
  if (!ve) {
    canvas.remove();
    return null;
  }

  let dpr: number = Math.min(window.devicePixelRatio || 1, muc.dpr);
  const nhipVe = boNhipVe(ve.gl);
  let nungXong = false;
  /** Khung đầu tiên đã vẽ XONG trên card. Lần vẽ đầu card còn dịch shader, có máy mất vài giây: đổi cảnh trước lúc đó thì
      nhãn của cảnh sống nằm trên ảnh toàn cảnh, lệch chỗ. */
  let san = false;
  let daVeLanDau = false;
  let raf = 0;
  let truoc = 0;
  /** Giờ của cảnh: đứng lại khi người học tạm dừng chuyển động. */
  let t = 0;
  let dungYen = false;
  let khoa: number | null = null;
  /** Góc người xem chọn (đích) và góc đang hiện (đuổi theo đích). */
  const dich = { ngang: HUONG_DAU.ngang, doc: HUONG_DAU.doc, phong: 1 };
  const hien = { ...dich };
  /** Tiền cảnh rút khỏi khung tới đâu. Đi theo từng khung VẼ, không bằng transition: transition bắt trình duyệt ghép hình ở đủ
      nhịp màn (144 Hz) cùng lúc card đang vẽ cảnh, hàng chờ đầy và mỗi chuyến bay khựng 270 ms (đo 22/12/2026, UHD 630). */
  let rut = 0;
  let bay: { tu: MayQuay; t0: number; ms: number } | null = null;
  let may: MayQuay = mayBoong(hien.ngang, hien.doc, 1.6);
  let keo: { id: number; x: number; y: number; xa: number } | null = null;
  let troChuot: { x: number; y: number } | null = null;
  const tt: { xong: TrangThai['xong']; tro: string | null; gan: number[] } = { xong: MOC.map(() => null), tro: null, gan: MOC.map(() => 0) };
  const truc = MOC.map(heTruc);

  const rong = () => canvas.clientWidth || 1;
  const cao = () => canvas.clientHeight || 1;
  const mayDich = (): MayQuay => {
    const ti = (rong() * (1 - Math.abs(op.lech()[0]))) / cao(); // phần khung không bị cột chữ che
    // Cảnh "thở": lắc rất chậm, dưới một độ, tắt khi tạm dừng.
    const lac = Math.sin(t * 0.13) * (khoa === null ? 0.7 : 3);
    if (khoa === null) return mayBoong(hien.ngang + lac, hien.doc + Math.sin(t * 0.09) * 0.3, ti, hien.phong);
    return mayMoc(MOC[khoa], ve.hinh[khoa], hien.ngang + lac, hien.doc, ti, hien.phong);
  };
  const diem = (p: V3) => chieu(p, may, rong(), cao(), op.lech());
  /** Tâm và bán kính (điểm ảnh) của mốc trên khung. */
  const mocTrenMan = (k: number) => {
    const d = diem(truc[k].tam);
    return { ...d, rx: ve.hinh[k].nua[0] * d.tiLe, ry: ve.hinh[k].nua[1] * d.tiLe };
  };
  const changTrenMan = (i: number) => {
    const v = khoa === null ? undefined : ve.hinh[khoa].vat.find((x) => x.chang === i);
    if (!v || khoa === null) return null;
    const d = diem(truc[khoa].doi(v.p));
    return { ...d, r: Math.max(v.r * d.tiLe, 4) };
  };
  const doNhip = boDieuToc((bac) => {
    if (bac === 2) {
      op.onHong();
      return;
    }
    dpr = Math.min(dpr, 0.85);
  });

  const lap = (now: number) => {
    raf = 0;
    if (!song || document.hidden) return;
    if (nhipVe.ban(now)) {
      danh();
      return;
    }
    if (daVeLanDau && !san) {
      san = true;
      op.onSan();
    }
    const dt = truoc ? Math.min(0.1, (now - truoc) / 1000) : 0;
    truoc = now;
    if (!nungXong) {
      // Nung từng dải một khung một lần: trang không đứng khựng lúc mở.
      nungXong = ve.buoc();
      danh();
      if (!nungXong) return;
    }
    if (!dungYen) t += dt;
    // Đuổi theo đích: mượt khi kéo, tới hẳn trong khoảng nửa giây.
    const k = dungYen ? 1 : 1 - Math.exp(-dt * 7);
    let lechCon = 0;
    for (const c of ['ngang', 'doc', 'phong'] as const) {
      hien[c] += (dich[c] - hien[c]) * k;
      lechCon = Math.max(lechCon, Math.abs(dich[c] - hien[c]));
    }
    may = mayDich();
    if (bay) {
      const u = bay.ms > 0 ? (now - bay.t0) / bay.ms : 1;
      if (u >= 1) {
        bay = null;
        op.onToi();
      } else {
        may = giuaHai(bay.tu, may, muot(u));
        may.goc += 9 * Math.sin(Math.PI * muot(u)); // mở góc giữa đường bay cho ra cảm giác lao tới
      }
    }
    const rutToi = khoa === null ? 0 : 1;
    rut += (rutToi - rut) * k;
    lechCon = Math.max(lechCon, Math.abs(rutToi - rut));
    // Con trỏ càng gần một mốc thì mốc càng sáng.
    MOC.forEach((_, i) => {
      let gan = khoa === i ? 1 : 0;
      if (khoa === null && troChuot && !keo) {
        const m = mocTrenMan(i);
        gan = kep(1.6 - Math.hypot((troChuot.x - m.x) / (m.rx * 1.35), (troChuot.y - m.y) / (m.ry * 1.6)) * 0.8, 0, 1);
      }
      if (khoa === null && tt.tro === `${i}:`) gan = 1;
      lechCon = Math.max(lechCon, Math.abs(gan - tt.gan[i]));
      tt.gan[i] += (gan - tt.gan[i]) * k;
    });
    ve.ve(may, t, dpr, op.lech(), tt);
    nhipVe.daVe(now);
    daVeLanDau = true;
    op.onKhung({ ngang: khoa === null ? hien.ngang - HUONG_DAU.ngang : 0, doc: khoa === null ? hien.doc - HUONG_DAU.doc : 0, rut });
    if (!dungYen && !bay && dt > 0 && nhipVe.deu()) doNhip(dt);
    if (!dungYen || bay || !san || lechCon > 0.005) danh();
  };
  /** Xin một khung. Đang tạm dừng thì chỉ vẽ khi có thay đổi. */
  const danh = () => {
    if (song && !raf && !document.hidden) raf = requestAnimationFrame(lap);
  };

  const dat = (ngang: number, doc: number) => {
    const g = khoa === null ? { n: GIOI_HAN.ngang, x: GIOI_HAN.xuong, l: GIOI_HAN.len } : { n: 38, x: -24, l: 24 };
    dich.ngang = kep(ngang, -g.n, g.n);
    dich.doc = kep(doc, g.x, g.l);
    danh();
  };
  const phong = (he: number) => {
    dich.phong = kep(dich.phong * he, khoa === null ? 1 : 0.75, 1.9);
    danh();
  };

  /** Vật dưới con trỏ: một khoá khi đứng ở boong, một chặng khi đang ghé khoá. */
  const duoi = (x: number, y: number): { khoa?: number; chang?: number } => {
    if (khoa !== null) {
      let gan = 26;
      let ra: { chang?: number } = {};
      bai[khoa].forEach((_, i) => {
        const c = changTrenMan(i);
        const xa = c ? Math.hypot(x - c.x, y - c.y) : 1e9;
        if (c && xa < Math.max(gan, c.r * 1.6) && xa < gan + c.r) {
          gan = xa;
          ra = { chang: i };
        }
      });
      return ra;
    }
    const k = MOC.findIndex((_, i) => {
      const m = mocTrenMan(i);
      return m.z > 0 && Math.abs(x - m.x) < m.rx * 1.05 && Math.abs(y - m.y) < m.ry * 1.1;
    });
    return k < 0 ? {} : { khoa: k };
  };
  const cho = (e: PointerEvent | WheelEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const xuong = (e: PointerEvent) => {
    if (e.button !== 0) return;
    keo = { id: e.pointerId, x: e.clientX, y: e.clientY, xa: 0 };
    khung.setPointerCapture(e.pointerId);
  };
  const re = (e: PointerEvent) => {
    troChuot = cho(e);
    if (keo && keo.id === e.pointerId) {
      const dx = e.clientX - keo.x;
      const dy = e.clientY - keo.y;
      keo.xa += Math.abs(dx) + Math.abs(dy);
      keo.x = e.clientX;
      keo.y = e.clientY;
      // Một điểm ảnh kéo bằng đúng một điểm ảnh trời trôi: trời dính vào con trỏ.
      const doMoiPx = may.goc / cao();
      const chieuKeo = khoa === null ? 1 : 2.2;
      if (keo.xa > 5) dat(dich.ngang - dx * doMoiPx * chieuKeo, dich.doc + dy * doMoiPx * chieuKeo * (khoa === null ? 1 : 0.6));
      khung.style.cursor = 'grabbing';
      return;
    }
    const v = duoi(troChuot.x, troChuot.y);
    khung.style.cursor = v.khoa !== undefined || v.chang !== undefined ? 'pointer' : 'grab';
    danh();
  };
  const len = (e: PointerEvent) => {
    if (!keo || keo.id !== e.pointerId) return;
    const bam = keo.xa <= 5;
    keo = null;
    if (!bam || e.type === 'pointercancel') return;
    const { x, y } = cho(e);
    const v = duoi(x, y);
    if (v.khoa !== undefined) op.onChonKhoa(v.khoa);
    else if (v.chang !== undefined) op.onChonChang(v.chang);
  };
  const roi = () => {
    troChuot = null;
    danh();
  };
  const lan = (e: WheelEvent) => {
    if (e.ctrlKey) return; // phóng cả trang: để trình duyệt lo
    e.preventDefault();
    phong(Math.exp(-e.deltaY * 0.0012));
  };
  const hienLai = () => {
    truoc = 0;
    danh();
  };
  const nghe = new AbortController();
  const dk = { signal: nghe.signal };
  khung.addEventListener('pointerdown', xuong, dk);
  khung.addEventListener('pointermove', re, dk);
  khung.addEventListener('pointerup', len, dk);
  khung.addEventListener('pointercancel', len, dk);
  khung.addEventListener('pointerleave', roi, dk);
  khung.addEventListener('wheel', lan, { ...dk, passive: false });
  document.addEventListener('visibilitychange', hienLai, dk);
  const coGian = new ResizeObserver(() => danh());
  coGian.observe(khung);
  danh();

  return {
    toi(k, ms) {
      if (k === khoa) return;
      const tu = may;
      const cu = khoa;
      khoa = k;
      // Rời một khoá thì về boong nhìn đúng hướng khoá đó, không giật về hướng lúc mở trang.
      Object.assign(dich, k === null && cu !== null ? { ngang: MOC[cu].phuongVi * 0.45, doc: HUONG_DAU.doc, phong: 1 } : { ngang: 0, doc: 0, phong: 1 });
      Object.assign(hien, dich);
      bay = { tu, t0: performance.now(), ms: dungYen ? 0 : ms };
      if (!bay.ms) rut = k === null ? 0 : 1;
      danh();
    },
    ketThucBay() {
      if (bay) bay.ms = 0;
      danh();
    },
    nhin: (ngang, doc) => dat(dich.ngang + ngang, dich.doc + doc),
    phong,
    tro(vat) {
      tt.tro = vat;
      danh();
    },
    tienDo(xong) {
      tt.xong = xong;
      danh();
    },
    tinh(co) {
      dungYen = co;
      truoc = 0;
      danh();
    },
    chieu(vat) {
      const [loai, so] = vat.split(':');
      const i = Number(so);
      if (loai === 'c') {
        const c = changTrenMan(i);
        return c ? { x: c.x, y: c.y + (khoa !== null && ve.hinh[khoa].soTaiCho ? 0 : c.r * 1.5 + 13), hien: c.z > 0 } : { x: 0, y: 0, hien: false };
      }
      const chan = diem(cong(truc[i].tam, nhanV(truc[i].len, -ve.hinh[i].nua[1] - 0.15)));
      return { x: chan.x, y: chan.y, hien: chan.z > 0 };
    },
    huy() {
      song = false;
      nghe.abort();
      coGian.disconnect();
      if (raf) cancelAnimationFrame(raf);
      ve.huy();
      canvas.remove();
    },
  };
}
