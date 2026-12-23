'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import SnowCap from '@/components/snow/SnowCap';
import { accessDangLuu } from '@/lib/api';
import { buocSau, cacCau, CAU, chuCho, conCauHoi, docCho, KHAO_SAT_TRONG, type Buoc, type BuocHoi, type Cho } from '@/lib/ho-so/cau-khao-sat';
import { phanMayChu } from '@/lib/ho-so/doc';
import { guiKhaoSat, luuKhaoSat } from '@/lib/ho-so/dong-bo';
import { veDuong } from '@/lib/ho-so/duong-hoc';
import { docHoiNhanh, ghiHoiNhanh, xoaHoiNhanh, type HoiNhanh } from '@/lib/ho-so/hoi-nhanh';
import { chuTuToken, datTatGoiY, docKhaoSatLuu, ghiKhaoSat, xoaKhaoSat, type Chu } from '@/lib/ho-so/kho';
import type { KhaoSat } from '@/lib/ho-so/kieu';
import { keoVaoMan } from '@/lib/keo-vao-man';
import { KHOA_DA_CHAO } from '@/lib/man-chao';

import CauKhaoSat from './CauKhaoSat';
import DuongView from './DuongView';
import css from './ho-so.module.css';
import KetQuaView from './KetQuaView';
import { useHoSo } from './useHoSo';

/* Kho câu hỏi khoảng 34 KB và chỉ người có gì để hỏi mới cần. */
const napHoi = () => import('./HoiNhanhView');
const HoiNhanhView = dynamic(napHoi, { ssr: false, loading: () => <p role="status">Đang mở câu hỏi…</p> });

const chuHienTai = () => chuTuToken(accessDangLuu());
const cungNgan = (a: Chu, b: Chu) => (a?.that ? a.id : 0) === (b?.that ? b.id : 0);

/** Đi bằng thẻ <a> thường, không phải Link: CSS của Góc học khoá cuộn cả trang và ở lại khi bấm Quay lại (xem ManChao). */
const GOC_HOC = '/';

/** Chạm hai lần liền tay thì cú thứ hai rơi vào câu sau, chỗ người học chưa kịp đọc. */
const KHOA_BAM_MS = 350;

/** Đã đi qua đây thì trang chủ không coi là người mới nữa: họ đang có chỗ bắt đầu riêng, không cần màn chào. */
const nhoDaChao = () => { try { localStorage.setItem(KHOA_DA_CHAO, '1'); } catch { /* kho bị chặn thì màn chào hiện lại, không mất gì */ } };

/**
 * /khao-sat: vài câu về mục tiêu, vài câu hỏi ngắn nếu người học nói đã biết gì, rồi chỗ bắt đầu kèm lý do. Trả lời câu nào
 * lưu câu đó, bỏ dở lúc nào cũng được. Chạy hết trên máy; tài khoản thật thì gửi thêm một bản lên máy chủ khi xong.
 */
export default function KhaoSatView() {
  const { hoSo, sanSang, docLai } = useHoSo();
  const [cho, setCho] = useState<Cho | null>(null);
  const [mo, setMo] = useState(false);
  const [khoaBam, setKhoaBam] = useState(false);
  /** Trang đang làm việc cho ai. Phiên hết giữa chừng thì đừng lặng lẽ ghi tiếp vào ngăn của khách. */
  const [chuTrang, setChuTrang] = useState<Chu>(null);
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
      setChuTrang((c) => c ?? chuHienTai());
      setCho(docCho(window.location.hash, docKhaoSatLuu(chuHienTai()).khaoSat ?? KHAO_SAT_TRONG));
      setMo(true);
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

  useEffect(() => {
    if (!khoaBam) return;
    const id = window.setTimeout(() => setKhoaBam(false), KHOA_BAM_MS);
    return () => window.clearTimeout(id);
  }, [khoaBam]);

  /* Câu trả lời ngắn đọc lại từ máy mỗi khi hồ sơ đổi: thẻ khác vừa trả lời thêm, hay tài khoản vừa đổi. */
  const hoi = useMemo<HoiNhanh | null>(() => (mo && hoSo ? docHoiNhanh(chuHienTai()) : null), [mo, hoSo]);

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
    const duoc = luuKhaoSat(moi, chuHienTai());
    if (duoc) nhoDaChao();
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
    /* Mục đầu trong lịch sử chưa mang tên câu, nên Quay lại về đó sẽ ra màn kết quả thay vì câu vừa rời. */
    if (!window.location.hash) window.history.replaceState(null, '', chuCho({ buoc, sua }));
    setKhoaBam(true);
    window.history.pushState(null, '', chuCho(moi));
    daLui.current += 1;
    setCho(moi);
  };

  const duong = useMemo(() => veDuong(hoSo, tenBai?.tenBai), [hoSo, tenBai]);

  if (!hoi) return <main className={css.trang}><div className={css.giay} aria-busy="true"><h1>Bắt đầu từ đâu?</h1><p>Đang mở…</p></div></main>;

  const chu = chuHienTai();
  if (chuTrang?.that && !cungNgan(chu, chuTrang)) {
    return (
      <main className={css.trang}>
        <div className={css.giay}>
          <h1>Phiên đăng nhập đã hết</h1>
          <p>Câu bạn đã trả lời vẫn còn trên máy này, trong ngăn của tài khoản. Đăng nhập lại để làm tiếp.</p>
          <div className={css.hangNut}>
            <Link href="/login" className={css.nutChinh}>Đăng nhập lại</Link>
            <button type="button" className={css.nutNhe} onClick={() => { setChuTrang(chu); di('muc-tieu'); }}>Làm tiếp không cần tài khoản</button>
          </div>
        </div>
      </main>
    );
  }

  const ghiHoi = (doi: (cu: HoiNhanh) => HoiNhanh) => {
    if (!ghiHoiNhanh(doi(docHoiNhanh(chu)), chu)) setKhongLuu(true);
    docLai();
  };
  const cac = cacCau(ks);
  const laCau = buoc !== 'hoi' && buoc !== 'ket-qua';
  const at = laCau ? cac.indexOf(buoc) : -1;
  const chonXong = (b: BuocHoi, moi: KhaoSat) => {
    const sau = buocSau(b, moi, hoi.tra, sua);
    di(sau, sau === 'mang' && sua);
  };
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
                  khoa={khoaBam}
                  tienDo={sua ? null : `Câu ${at + 1} trong ${cac.length}`}
                  onChon={(v) => {
                    const moi: KhaoSat = { ...ks, [CAU[buoc].truong]: v };
                    if (ghi(moi) && CAU[buoc].kieu === 'mot') chonXong(buoc, moi);
                  }}
                  onTiep={() => chonXong(buoc, ks)}
                />
                <div className={css.hangNut}>
                  {(at > 0 || sua) && (
                    <button type="button" className={css.nutNhe} disabled={khoaBam} onClick={() => (daLui.current ? window.history.back() : di(sua ? 'ket-qua' : cac[at - 1]))}>Quay lại</button>
                  )}
                  {!sua && <button type="button" className={css.nutNhe} disabled={khoaBam} onClick={() => chonXong(buoc, ks)}>Bỏ qua câu này</button>}
                  {!sua && <a href={GOC_HOC} className={css.nutNhe} onClick={() => { if (!hoSo.daHoi) ghi(null); }}>Để sau</a>}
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
                onTra={(t) => ghiHoi((cu) => ({ ...cu, tra: [...cu.tra, { ...t, luc: Date.now() }], tuDau: false }))}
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
                  if (lamLai) ghiHoi((cu) => ({ tra: [], luot: cu.luot + 1, tuDau: false }));
                  di('hoi', !lamLai || !conCauHoi(ks, []));
                }}
                onTuDau={(tuDau) => ghiHoi((cu) => ({ ...cu, tuDau }))}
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
                  /* Khách đã tắt gợi ý cũng vậy: xoá câu trả lời không phải là bật gợi ý lại. */
                  if (chu?.that || hoSo.tatGoiY) ghiKhaoSat(null, chu);
                  else xoaKhaoSat(chu);
                  xoaHoiNhanh(chu);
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
          <a href={GOC_HOC}>Về góc học</a>
        </footer>
      </div>
    </main>
  );
}
