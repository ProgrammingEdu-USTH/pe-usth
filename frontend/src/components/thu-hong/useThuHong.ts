'use client';

import { useCallback, useRef, useState } from 'react';

import { thuTrongTrinhDuyet } from '@/lib/thu-hong/chay';
import { cungDoan } from '@/lib/thu-hong/doan-ma';
import type { CaCu, CauHoi, GiaDinh, KetQuaThu, PhatHien, ThuXong, ViDu } from '@/lib/thu-hong/kieu';
import { nhanGiaDinh, noiKhop, noiPhatHien, tenDauVao } from '@/lib/thu-hong/loi-noi';

const MOI_DOT = 3;

/** Điều người học đã nói với máy về đoạn mã này. Sống qua các lần sửa, mất khi đổi sang đoạn mã khác. */
export type PhienThu = {
  giaDinh: GiaDinh[];
  boQua: { khoa: string; nhan: string }[];
  viDu: (ViDu & { dauVao: string })[];
  khongChac: Pick<ViDu, 'ten' | 'vao'>[];
  ca: (CaCu & { dauVao: string })[];
  soHoi: number;
};
const PHIEN_MOI: PhienThu = { giaDinh: [], boQua: [], viDu: [], khongChac: [], ca: [], soHoi: MOI_DOT };

export type TrangThu =
  | { status: 'dong' }
  | { status: 'dang' }
  | { status: 'loi' }
  | { status: 'xong'; kq: KetQuaThu; nguon: string; phien: PhienThu; luot: number };

/** Đang ở câu hỏi nào, và câu vừa trả lời ra sao. */
export type HoiDap = {
  i: number;
  dang: boolean;
  /** Câu trước khớp: nói lại một dòng ở trên câu mới. */
  truoc: string | null;
  ket: { loai: 'lech'; mong: string } | { loai: 'khong-chac' } | { loai: 'chua-hieu' } | { loai: 'hong' } | null;
};
const HOI_MOI: HoiDap = { i: 0, dang: false, truoc: null, ket: null };

/** Đầu vào đang hiện trên màn thành một ca để kiểm lại: sửa mã xong, máy tự thử đúng đầu vào đó trước. */
const thanhCa = (p: Pick<PhatHien, 'loai' | 'khoa' | 'args' | 'mong' | 'goi' | 'vao'>, ten: string | null): PhienThu['ca'][number] => ({
  ten,
  loai: p.loai,
  khoa: p.khoa,
  args: p.args,
  dauVao: tenDauVao(p),
  mong: p.mong,
});

/** Câu trả lời lệch với mã, dựng thành một phát hiện để hiện cùng một khung với mọi phát hiện khác. */
export const lechThanhPhatHien = (h: CauHoi, mong: string): PhatHien => ({
  ...h,
  loai: 'vi-du',
  khoa: `vi-du|${h.ten ?? ''}|${h.args}`,
  chayDuoc: null,
  giaDinh: [],
  mong,
});

export function useThuHong(layMa: () => string) {
  const [trang, setTrang] = useState<TrangThu>({ status: 'dong' });
  const [phien, setPhien] = useState<PhienThu>(PHIEN_MOI);
  const [hoi, setHoi] = useState<HoiDap>(HOI_MOI);
  const phienRef = useRef(phien);
  const dangRef = useRef(false);
  const luotRef = useRef(0);
  /** Đổi sang đoạn mã khác giữa lúc máy đang thử: kết quả về muộn là của đoạn cũ, bỏ đi. */
  const doanRef = useRef(0);
  const xongRef = useRef<Extract<TrangThu, { status: 'xong' }> | null>(null);

  const ghi = useCallback((doi: Partial<PhienThu>) => {
    phienRef.current = { ...phienRef.current, ...doi };
    setPhien(phienRef.current);
  }, []);

  const thu = useCallback(async (doi: Partial<PhienThu> = {}) => {
    if (dangRef.current) return;
    dangRef.current = true;
    const nguon = layMa();
    const doan = doanRef.current;
    if (xongRef.current && !cungDoan(xongRef.current.nguon, nguon)) {
      xongRef.current = null;
      ghi(PHIEN_MOI);
    }
    const truoc = xongRef.current;
    ghi(doi);
    if (truoc && truoc.nguon !== nguon && truoc.kq.loai === 'xong') {
      const { thay, ten } = truoc.kq;
      const them = thay.map((x) => thanhCa(x, ten));
      ghi({ ca: [...them, ...phienRef.current.ca.filter((c) => !them.some((t) => t.khoa === c.khoa))].slice(0, 12) });
    }
    const p = phienRef.current;
    setTrang({ status: 'dang' });
    setHoi(HOI_MOI);
    try {
      const kq = await thuTrongTrinhDuyet(nguon, {
        giaDinh: p.giaDinh,
        boQua: p.boQua.map((b) => b.khoa),
        viDu: p.viDu.map(({ ten, vao, ra }) => ({ ten, vao, ra })),
        khongChac: p.khongChac,
        soHoi: p.soHoi,
        kiemLai: p.ca,
      });
      if (doan !== doanRef.current) {
        setTrang({ status: 'dong' });
        return;
      }
      luotRef.current += 1;
      xongRef.current = { status: 'xong', kq, nguon, phien: p, luot: luotRef.current };
      setTrang(xongRef.current);
    } catch {
      setTrang({ status: 'loi' });
    } finally {
      dangRef.current = false;
    }
  }, [ghi, layMa]);

  /** Người học trả lời một câu. Chỉ chạy đúng đầu vào đó trên bản mã đã hỏi, nên gần như tức thì. */
  const traLoi = useCallback(async (h: CauHoi, chu: string) => {
    const nguon = xongRef.current?.nguon;
    if (dangRef.current || nguon === undefined) return;
    dangRef.current = true;
    setHoi((x) => ({ ...x, dang: true, ket: null }));
    const v = { ten: h.ten, vao: h.args, ra: chu.trim() };
    try {
      const kq = await thuTrongTrinhDuyet(nguon, { doi: v });
      if (kq.loai !== 'doi') throw new Error(kq.loai);
      if (kq.khop === null) {
        setHoi((x) => ({ ...x, dang: false, ket: { loai: 'chua-hieu' } }));
        return;
      }
      const p = phienRef.current;
      ghi({ viDu: [...p.viDu.filter((c) => c.ten !== v.ten || c.vao !== v.vao), { ...v, dauVao: tenDauVao(h) }] });
      if (kq.khop) {
        setHoi((x) => ({ i: x.i + 1, dang: false, truoc: noiKhop(h), ket: null }));
      } else {
        const ca = thanhCa(lechThanhPhatHien(h, v.ra), h.ten);
        ghi({ ca: [ca, ...p.ca.filter((c) => c.khoa !== ca.khoa)].slice(0, 12) });
        setHoi((x) => ({ ...x, dang: false, ket: { loai: 'lech', mong: v.ra } }));
      }
    } catch {
      setHoi((x) => ({ ...x, dang: false, ket: { loai: 'hong' } }));
    } finally {
      dangRef.current = false;
    }
  }, [ghi]);

  const nhoKhongChac = useCallback((c: Pick<ViDu, 'ten' | 'vao'>) => {
    const p = phienRef.current;
    ghi({
      viDu: p.viDu.filter((v) => v.ten !== c.ten || v.vao !== c.vao),
      ca: p.ca.filter((x) => x.loai !== 'vi-du' || x.ten !== c.ten || x.args !== c.vao),
      khongChac: [...p.khongChac.filter((v) => v.ten !== c.ten || v.vao !== c.vao), { ten: c.ten, vao: c.vao }],
    });
  }, [ghi]);
  const khongChac = useCallback((h: CauHoi) => {
    nhoKhongChac({ ten: h.ten, vao: h.args });
    setHoi((x) => ({ ...x, truoc: null, ket: { loai: 'khong-chac' } }));
  }, [nhoKhongChac]);
  /** Sang câu sau. `h`: người học nhận là mình tính nhầm ở câu này, nên điều đã nói không tính nữa. */
  const sangCau = useCallback((h?: CauHoi) => {
    if (h) nhoKhongChac({ ten: h.ten, vao: h.args });
    setHoi((x) => ({ ...HOI_MOI, i: x.i + 1 }));
  }, [nhoKhongChac]);
  const hoiThem = useCallback(() => {
    const p = phienRef.current;
    return thu({ soHoi: p.viDu.length + p.khongChac.length + MOI_DOT });
  }, [thu]);

  /** Người học nói "đầu vào này không bao giờ có" hoặc "đúng ý mình": nhớ lấy, rồi tìm tiếp chỗ khác. */
  const bo = useCallback((phat: PhatHien, kq: Pick<ThuXong, 'dich' | 'ten'>) => {
    if (phat.loai === 'vi-du') {
      nhoKhongChac({ ten: kq.ten, vao: phat.args });
      return thu();
    }
    const p = phienRef.current;
    const ca = p.ca.filter((c) => c.khoa !== phat.khoa);
    const g = phat.giaDinh[0];
    if (g && ['loi', 'lau'].includes(phat.loai)) return thu({ ca, giaDinh: [...p.giaDinh, g] });
    return thu({ ca, boQua: [...p.boQua, { khoa: phat.khoa, nhan: noiPhatHien(phat, kq.dich).tieuDe }] });
  }, [nhoKhongChac, thu]);

  /** Gỡ một điều đã nói nhầm. */
  const rut = useCallback((i: number) => {
    const p = phienRef.current;
    return i < p.giaDinh.length
      ? thu({ giaDinh: p.giaDinh.filter((_, j) => j !== i) })
      : thu({ boQua: p.boQua.filter((_, j) => j !== i - p.giaDinh.length) });
  }, [thu]);

  const dong = useCallback(() => {
    if (!dangRef.current) setTrang({ status: 'dong' });
  }, []);
  /** Đoạn mã khác hẳn vừa vào ô soạn: những điều đã nói về đoạn cũ không còn đúng. */
  const quen = useCallback(() => {
    doanRef.current += 1;
    phienRef.current = PHIEN_MOI;
    xongRef.current = null;
    setPhien(PHIEN_MOI);
    setHoi(HOI_MOI);
    if (!dangRef.current) setTrang({ status: 'dong' });
  }, []);

  return {
    trang, phien, hoi, daNoi: [...phien.giaDinh.map(nhanGiaDinh), ...phien.boQua.map((b) => b.nhan)],
    thu, traLoi, khongChac, sangCau, hoiThem, bo, rut, dong, quen,
  };
}
export type ThuHong = ReturnType<typeof useThuHong>;
