'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import SnowCap from '@/components/snow/SnowCap';
import { accessDangLuu } from '@/lib/api';
import { buocSau, cacCau, CAU, chuCho, conCauHoi, docCho, KHAO_SAT_TRONG, type Buoc, type BuocHoi, type Cho } from '@/lib/ho-so/cau-khao-sat';
import { phanMayChu } from '@/lib/ho-so/doc';
import { guiKhaoSat } from '@/lib/ho-so/dong-bo';
import { veDuong } from '@/lib/ho-so/duong-hoc';
import { docHoiNhanh, ghiHoiNhanh, HOI_NHANH_TRONG, xoaHoiNhanh, type HoiNhanh } from '@/lib/ho-so/hoi-nhanh';
import { chuTuToken, datTatGoiY, docKhaoSatLuu, ghiKhaoSat, xoaKhaoSat } from '@/lib/ho-so/kho';
import type { KhaoSat } from '@/lib/ho-so/kieu';
import { keoVaoMan } from '@/lib/keo-vao-man';

import CauKhaoSat from './CauKhaoSat';
import DuongView from './DuongView';
import css from './ho-so.module.css';
import KetQuaView from './KetQuaView';
import { useHoSo } from './useHoSo';

/* Kho câu hỏi khoảng 34 KB và chỉ người có gì để hỏi mới cần. */
const napHoi = () => import('./HoiNhanhView');
const HoiNhanhView = dynamic(napHoi, { ssr: false, loading: () => <p role="status">Đang mở câu hỏi…</p> });

const chuHienTai = () => chuTuToken(accessDangLuu());

/**
 * /khao-sat: vài câu về mục tiêu, vài câu hỏi ngắn nếu người học nói đã biết gì, rồi chỗ bắt đầu kèm lý do. Trả lời câu nào
 * lưu câu đó, bỏ dở lúc nào cũng được. Chạy hết trên máy; tài khoản thật thì gửi thêm một bản lên máy chủ khi xong.
 */
export default function KhaoSatView() {
  const { hoSo, sanSang, docLai } = useHoSo();
  const [cho, setCho] = useState<Cho | null>(null);
  const [hoi, setHoi] = useState<HoiNhanh | null>(null);
  const [khongLuu, setKhongLuu] = useState(false);
  const [tenBai, setTenBai] = useState<typeof import('@/lib/ho-so/ten-bai') | null>(null);
  const than = useRef<HTMLDivElement>(null);
  const daLui = useRef(0);

  const ks = hoSo.khaoSat ?? KHAO_SAT_TRONG;
  /* Địa chỉ chưa nói ở câu nào: ai trả lời rồi, kể cả ở máy khác, thì thấy kết quả chứ không bị hỏi lại từ đầu. */
  const { buoc, sua } = cho ?? { buoc: (hoSo.khaoSat ? 'ket-qua' : 'muc-tieu') as Buoc, sua: false };

  useEffect(() => {
    if (!sanSang) return;
    const theoDiaChi = () => {
      setCho(docCho(window.location.hash, docKhaoSatLuu(chuHienTai()).khaoSat ?? KHAO_SAT_TRONG));
      setHoi(docHoiNhanh(chuHienTai()));
    };
    const id = window.requestAnimationFrame(theoDiaChi);
    const lui = () => {
      daLui.current = Math.max(0, daLui.current - 1);
      theoDiaChi();
    };
    window.addEventListener('popstate', lui);
    void import('@/lib/ho-so/ten-bai').then(setTenBai);
    return () => {
      window.cancelAnimationFrame(id);
      window.removeEventListener('popstate', lui);
    };
  }, [sanSang]);

  /* Đổi câu mà để nguyên chỗ cuộn thì trên điện thoại trông như nút hỏng: đưa đầu câu mới vào màn. */
  const choCu = useRef('');
  const khoa = hoi ? buoc : '';
  useEffect(() => {
    if (choCu.current && khoa && choCu.current !== khoa) {
      than.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
      keoVaoMan(than.current, { tuDau: true, canThay: 320 });
    }
    choCu.current = khoa;
  }, [khoa]);

  const ghi = useCallback((moi: KhaoSat | null) => {
    const duoc = ghiKhaoSat(moi, chuHienTai());
    setKhongLuu(!duoc);
    docLai();
    return duoc;
  }, [docLai]);

  const di = (toi: Buoc, dangSua = false) => {
    if (toi === 'da-lam' || toi === 'hoi') void napHoi();
    if (toi === 'ket-qua') {
      /* Bỏ qua mọi câu cũng là một câu trả lời: đừng tự mở khảo sát lần nữa. */
      if (!hoSo.daHoi && !docKhaoSatLuu(chuHienTai()).daHoi) ghi(null);
      void guiKhaoSat(phanMayChu()).then(docLai);
    }
    const moi = { buoc: toi, sua: dangSua };
    window.history.pushState(null, '', chuCho(moi));
    daLui.current += 1;
    setCho(moi);
  };

  const duong = useMemo(() => veDuong(hoSo, tenBai?.tenBai), [hoSo, tenBai]);

  if (!hoi) return <main className={css.trang}><div className={css.giay} aria-busy="true"><h1>Bắt đầu từ đâu?</h1><p>Đang mở…</p></div></main>;

  const ghiHoi = (moi: HoiNhanh) => {
    if (!ghiHoiNhanh(moi, chuHienTai())) setKhongLuu(true);
    setHoi(moi);
    docLai();
  };
  const cac = cacCau(ks);
  const laCau = buoc !== 'hoi' && buoc !== 'ket-qua';
  const at = laCau ? cac.indexOf(buoc) : -1;
  const chonXong = (b: BuocHoi, moi: KhaoSat) => {
    const sau = buocSau(b, moi, hoi.tra, sua);
    di(sau, sau === 'mang' && sua);
  };
  const chu = chuHienTai();

  return (
    <main className={css.trang}>
      <div className={css.mepGiay}><SnowCap inset={26} /></div>
      <div className={css.giay}>
        <h1>Bắt đầu từ đâu?</h1>
        {khongLuu && (
          <p className={css.canhBao} role="alert">
            Trình duyệt này đang chặn lưu dữ liệu, nên PE không nhớ được câu trả lời. Bạn vẫn học được: <Link href="/lesson/python_advanced?lesson=0">mở bài 1</Link>.
          </p>
        )}
        <div className={css.hai}>
          <div ref={than} className={css.than}>
            {laCau && (
              <>
                <CauKhaoSat
                  buoc={buoc}
                  khaoSat={ks}
                  tienDo={sua ? null : `Câu ${at + 1} trong ${cac.length}`}
                  onChon={(v) => {
                    const moi: KhaoSat = { ...ks, [CAU[buoc].truong]: v };
                    if (ghi(moi) && CAU[buoc].kieu === 'mot') chonXong(buoc, moi);
                  }}
                  onTiep={() => chonXong(buoc, ks)}
                />
                <div className={css.hangNut}>
                  {(at > 0 || sua) && (
                    <button type="button" className={css.nutNhe} onClick={() => (daLui.current ? window.history.back() : di(sua ? 'ket-qua' : cac[at - 1]))}>Quay lại</button>
                  )}
                  {!sua && <button type="button" className={css.nutNhe} onClick={() => chonXong(buoc, ks)}>Bỏ qua câu này</button>}
                  {!sua && <Link href="/" className={css.nutNhe} onClick={() => { if (!hoSo.daHoi) ghi(null); }}>Để sau</Link>}
                </div>
              </>
            )}
            {buoc === 'hoi' && (
              <HoiNhanhView
                key={`${hoi.luot}-${sua}`}
                khai={ks.skill_detail}
                duong={duong.phan.flatMap((p) => p.bai.map((b) => b.ma))}
                traDau={hoi.tra}
                luot={hoi.luot}
                moRong={sua}
                onTra={(t) => ghiHoi({ ...hoi, tra: [...hoi.tra, { ...t, luc: Date.now() }], tuDau: false })}
                onXong={() => di('ket-qua')}
              />
            )}
            {buoc === 'ket-qua' && (
              <KetQuaView
                hoSo={hoSo}
                hoi={hoi}
                duong={duong}
                tenBai={tenBai}
                noiLuu={!chu?.that ? 'khach' : phanMayChu()?.coKhaoSat && docKhaoSatLuu(chu).daGui ? 'tai-khoan' : 'may'}
                onSua={(b) => di(b, true)}
                onHoiThem={(lamLai) => {
                  if (lamLai) ghiHoi({ tra: [], luot: hoi.luot + 1, tuDau: false });
                  di('hoi', !lamLai || !conCauHoi(ks, []));
                }}
                onTuDau={(tuDau) => ghiHoi({ ...hoi, tuDau })}
                onTatGoiY={(tat) => {
                  datTatGoiY(tat, chuHienTai());
                  docLai();
                }}
                onTaiVe={() => {
                  const a = document.createElement('a');
                  a.href = URL.createObjectURL(new Blob([JSON.stringify({ hoSo, cauHoiNgan: hoi }, null, 2)], { type: 'application/json' }));
                  a.download = 'ho-so-hoc-tap-pe.json';
                  a.click();
                  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
                }}
                onXoa={() => {
                  /* Tài khoản thật thì phải để lại dấu "đã hỏi, không có câu trả lời", nếu không bản cũ ở máy chủ lại hiện ra. */
                  if (chu?.that) ghi(null);
                  else xoaKhaoSat(chu);
                  xoaHoiNhanh(chu);
                  setHoi(HOI_NHANH_TRONG);
                  docLai();
                  void guiKhaoSat(phanMayChu());
                  di('muc-tieu');
                }}
              />
            )}
          </div>
          <DuongView duong={duong} />
        </div>
        <footer className={css.chan}>
          <Link href="/lo-trinh">Xem cả bản đồ</Link>
          <Link href="/">Về góc học</Link>
        </footer>
      </div>
    </main>
  );
}
