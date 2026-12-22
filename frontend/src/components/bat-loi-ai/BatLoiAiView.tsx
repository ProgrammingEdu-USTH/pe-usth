'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

import { PyodideRunner } from '@/components/python-studio/runner/pyodide-runner';
import SnowCap from '@/components/snow/SnowCap';
import { chuongTrinhThu, docKetQuaThu } from '@/lib/bat-loi-ai/cham';
import { docDauVao } from '@/lib/bat-loi-ai/dau-vao';
import {
  baiMoi, buocSau, cauCho, deSau, deTruoc, docBai, ghiBai, HOI, sachLop, type BaiLam, type Buoc, type CauTraLoi, type Hoi,
} from '@/lib/bat-loi-ai/phieu';
import { cauCuaDe, LUYEN, MEO } from '@/lib/bat-loi-ai/vu-viec';
import { keoVaoMan } from '@/lib/keo-vao-man';

import css from './bat-loi-ai.module.css';
import CauDo from './CauDo';
import PhieuView from './PhieuView';
import VuLuyenView, { type ChayPython } from './VuLuyenView';

const NUT_TIEP: Partial<Record<Buoc, string>> = { luyen: 'Vào vụ luyện', sau: 'Đo lần hai', phieu: 'Xem phiếu của mình' };
const PHAN_CUA_BUOC = { truoc: 0, luyen: 1, sau: 2 } as const;

function CauHoi({ h, chon, onChon }: { h: Hoi; chon: number | undefined; onChon: (i: number) => void }) {
  return (
    <fieldset className={css.hoi}>
      <legend>{HOI[h].hoi}</legend>
      <div>
        {HOI[h].dap.map((d, i) => (
          <label key={d}>
            <input type="radio" name={`bla-${h}`} checked={chon === i} onChange={() => onChon(i)} />
            <span>{d}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Buổi thử khoảng 15 phút: đo, luyện, đo lại. Không gọi máy chủ, không cần tài khoản. */
export default function BatLoiAiView() {
  const [bai, setBai] = useState<BaiLam | null>(null);
  const [khongLuu, setKhongLuu] = useState(false);
  const [kiem, setKiem] = useState<'' | 'dang' | 'hong'>('');
  const [trangThai, setTrangThai] = useState('');
  const runner = useRef<PyodideRunner | null>(null);
  const giay = useRef<[number, number, number]>([0, 0, 0]);
  const than = useRef<HTMLDivElement>(null);
  const moiNhat = useRef<BaiLam | null>(null);

  const taoMoi = useCallback((them: Partial<Pick<BaiLam, 'ma' | 'lan' | 'lop' | 'hoi'>> = {}) => {
    const q = new URLSearchParams(window.location.search);
    const de = q.get('de')?.toUpperCase();
    giay.current = [0, 0, 0];
    return {
      ...baiMoi({
        byte: crypto.getRandomValues(new Uint8Array(6)), lop: sachLop(q.get('lop')), de: de === 'A' || de === 'B' ? de : null,
        chiaNhom: q.get('sosanh') === '1',
      }),
      ...them,
    };
  }, []);

  useEffect(() => {
    /* Đọc sau khung hình đầu: máy chủ không thấy được `localStorage` và `?lop=`. */
    const id = window.requestAnimationFrame(() => {
      const cu = docBai();
      const lop = sachLop(new URLSearchParams(window.location.search).get('lop'));
      if (cu) giay.current = [...cu.giay];
      setBai(cu ? { ...cu, lop: cu.lop === '0' || cu.buoc === 'mo' ? (lop === '0' ? cu.lop : lop) : cu.lop } : taoMoi());
    });
    return () => window.cancelAnimationFrame(id);
  }, [taoMoi]);

  const buoc = bai?.buoc;
  const dangLam = !!buoc && buoc !== 'mo' && buoc !== 'phieu';
  /* Python nặng khoảng 6 MB: chỉ nạp sẵn khi người học đã bấm bắt đầu, lúc họ còn đọc bốn câu đầu. */
  useEffect(() => {
    if (!dangLam) return;
    const r = new PyodideRunner();
    runner.current = r;
    r.prewarm([]);
    return () => {
      r.dispose();
      runner.current = null;
    };
  }, [dangLam]);

  /* Đồng hồ chỉ chạy khi trang đang được nhìn: người học đi pha trà thì phút đó không phải phút làm bài. */
  useEffect(() => {
    if (!buoc || !(buoc in PHAN_CUA_BUOC)) return;
    const phan = PHAN_CUA_BUOC[buoc as keyof typeof PHAN_CUA_BUOC];
    const id = window.setInterval(() => {
      if (!document.hidden) giay.current[phan] += 1;
    }, 1000);
    return () => window.clearInterval(id);
  }, [buoc]);

  useEffect(() => {
    if (!bai) return;
    moiNhat.current = bai;
    setKhongLuu(!ghiBai({ ...bai, giay: [...giay.current] }));
  }, [bai]);
  useEffect(() => {
    const ghi = () => moiNhat.current && ghiBai({ ...moiNhat.current, giay: [...giay.current] });
    window.addEventListener('pagehide', ghi);
    return () => window.removeEventListener('pagehide', ghi);
  }, []);

  const doi = useCallback((f: (b: BaiLam) => Partial<BaiLam>) => {
    setBai((b) => (b ? { ...b, ...f(b), giay: [...giay.current] } : b));
  }, []);

  /* Đổi câu mà để nguyên chỗ cuộn thì trên điện thoại trông như nút hỏng: đưa đầu câu mới vào màn. */
  const cho = bai ? `${bai.buoc}-${bai.i}` : '';
  const choCu = useRef('');
  useEffect(() => {
    if (choCu.current && cho && choCu.current !== cho) {
      than.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
      keoVaoMan(than.current, { tuDau: true, canThay: 320 });
    }
    choCu.current = cho;
  }, [cho]);

  const chay: ChayPython = useCallback(async (y) => {
    const r = runner.current;
    if (!r) return null;
    const kq = await r.run({ ...y, forbid: [], files: [], dataFiles: [], stdin: [], packages: [] }, setTrangThai);
    setTrangThai('');
    return kq;
  }, []);

  /** Chạy mọi ca người học đã đưa ra trong phần vừa xong, một lượt. */
  const kiemCa = useCallback(async () => {
    const b = moiNhat.current;
    if (!b) return;
    const cac = cauCho(b).flatMap((vu) => {
      const d = docDauVao(b.cau[vu.id].vao ?? '', vu.thamSo);
      return d.ok ? [{ vu, vao: d.giaTri }] : [];
    });
    if (!cac.length) return;
    setKiem('dang');
    const r = await chay({ code: chuongTrinhThu(cac), tests: [] });
    if (!r) return; // đã rời bước này
    const kq = r.error ? null : docKetQuaThu(r.output, cac.length);
    if (!kq) {
      setKiem('hong');
      return;
    }
    setKiem('');
    doi((cu) => ({
      cau: { ...cu.cau, ...Object.fromEntries(cac.map(({ vu }, i) => [vu.id, { ...cu.cau[vu.id], kq: kq[i].khac ? 'chung-minh' : 'thieu' } as CauTraLoi])) },
    }));
  }, [chay, doi]);

  useEffect(() => {
    if (buoc !== 'het-truoc' && buoc !== 'het-sau') return;
    const id = window.setTimeout(() => void kiemCa(), 0);
    return () => window.clearTimeout(id);
  }, [buoc, kiemCa]);

  if (!bai) return <main className={css.trang}><div className={css.giay} aria-busy="true"><h1>Bắt lỗi AI</h1><p>Đang mở…</p></div></main>;

  const tiep = () => doi((b) => ({ buoc: buocSau(b), i: 0 }));
  const cacPhan = bai.nhom === 'giua' ? ['Đo lần một', 'Luyện', 'Đo lần hai'] : ['Đo lần một', 'Đo lần hai', 'Luyện'];
  const tenPhan = { mo: '', truoc: 'Đo lần một', 'het-truoc': 'Đo lần một', luyen: 'Luyện', meo: 'Luyện', sau: 'Đo lần hai', 'het-sau': 'Đo lần hai', phieu: '' }[bai.buoc];
  const phan = cacPhan.indexOf(tenPhan);
  const sapToi = buocSau(bai);
  const de = bai.buoc === 'truoc' ? deTruoc(bai) : deSau(bai);
  const cau = cauCuaDe(de)[bai.i];
  const conCho = cauCho(bai).length;

  const trangThaiKiem = conCho > 0 && (
    <div className={css.kiem} role="status">
      {kiem === 'hong' ? (
        <>
          <p>Chưa chạy thử được các ca của bạn. Thường là do mạng chậm khi tải Python.</p>
          <button type="button" className={css.nutNhe} onClick={() => void kiemCa()}>Thử lại</button>
        </>
      ) : (
        <p>{trangThai || 'Đang chạy thử các ca bạn đưa ra…'}</p>
      )}
    </div>
  );

  const haiCauCuoi = (
    <div className={css.cacHoi}>
      {(['kho', 'lai'] as const).map((h) => (
        <CauHoi key={h} h={h} chon={bai.hoi[h]} onChon={(i) => doi((b) => ({ hoi: { ...b.hoi, [h]: i } }))} />
      ))}
    </div>
  );

  return (
    <main className={css.trang}>
      <div className={css.mepGiay}><SnowCap inset={26} /></div>
      <div className={css.giay}>
        <header className={css.dau}>
          <h1>Bắt lỗi AI</h1>
          {phan >= 0 && (
            <ol className={css.chang} aria-label="Tiến độ">
              {cacPhan.map((ten, i) => (
                <li key={ten} aria-current={phan === i ? 'step' : undefined} data-xong={phan > i || undefined}>{ten}</li>
              ))}
            </ol>
          )}
        </header>
        {khongLuu && <p className={css.canhBao} role="status">Trình duyệt đang chặn lưu. Đừng tải lại trang trước khi chép mã phiếu.</p>}

        <div ref={than} className={css.than}>
          {bai.buoc === 'mo' && (
            <div className={css.moDau}>
              <div>
                <h2 tabIndex={-1}>AI nói mã của nó chạy đúng. Bạn có tin không?</h2>
                <p>
                  Bạn sẽ đọc mười đoạn Python ngắn, viết theo kiểu trợ lý AI hay trả lời. Đoạn nào dùng được thì nói dùng được. Đoạn nào sai thì
                  đưa ra một đầu vào làm nó sai.
                </p>
                <ul>
                  <li>Khoảng 15 phút: tám câu đo và hai vụ luyện.</li>
                  <li>Cần đọc được <code>if</code>, <code>for</code>, danh sách và hàm.</li>
                  <li>Không cần tài khoản. Bài làm chỉ nằm trên máy này.</li>
                  <li>Làm một mình, đừng hỏi AI: mục đích là xem bạn đọc mã thế nào.</li>
                </ul>
                <p className={css.nho}>Các đoạn mã do nhóm Programming EDU soạn, lỗi được cài có chủ đích.</p>
              </div>
              <div>
                <div className={css.cacHoi}>
                  {(['hoc', 'ai'] as const).map((h) => (
                    <CauHoi key={h} h={h} chon={bai.hoi[h]} onChon={(i) => doi((b) => ({ hoi: { ...b.hoi, [h]: i } }))} />
                  ))}
                </div>
                <button type="button" className={css.nutChinh} onClick={tiep}>Bắt đầu</button>
                <p className={css.nho}>Hai câu hỏi trên không bắt buộc.{bai.lop !== '0' && ` Mã buổi của bạn: ${bai.lop}.`}</p>
              </div>
            </div>
          )}

          {(bai.buoc === 'truoc' || bai.buoc === 'sau') && (
            <>
              <h2 tabIndex={-1}><small>Câu {bai.i + 1} trên 4</small>{cau.ten}</h2>
              <CauDo
                key={cau.id}
                vu={cau}
                cuoi={bai.i === 3}
                onXong={(t) => doi((b) => ({
                  cau: { ...b.cau, [cau.id]: t },
                  ...(b.i < 3 ? { i: b.i + 1 } : { buoc: buocSau(b), i: 0 }),
                }))}
              />
            </>
          )}

          {(bai.buoc === 'het-truoc' || bai.buoc === 'het-sau') && (
            <div className={css.mo}>
              <h2 tabIndex={-1}>{bai.buoc === 'het-truoc' ? 'Xong lần đo một' : 'Xong lần đo hai'}</h2>
              {sapToi === 'luyen' && <p>Kết quả để cuối buổi mới mở. Giờ là hai vụ luyện: bạn tìm ca làm mã sai, thấy kết quả ngay, rồi sửa lại cho đúng.</p>}
              {sapToi === 'sau' && <p>Kết quả để cuối buổi mới mở. Giờ là bốn đoạn mã khác, cách trả lời giống lần đầu.</p>}
              {sapToi === 'phieu' && haiCauCuoi}
              {trangThaiKiem}
              <button type="button" className={css.nutChinh} disabled={conCho > 0 && kiem !== 'hong'} onClick={tiep}>{NUT_TIEP[sapToi]}</button>
            </div>
          )}

          {bai.buoc === 'luyen' && (
            <>
              <h2 tabIndex={-1}><small>Vụ luyện {bai.i + 1} trên {LUYEN.length}</small>{LUYEN[bai.i].ten}</h2>
              {trangThai && <p className={css.kiem} role="status">{trangThai}</p>}
              <VuLuyenView
                key={LUYEN[bai.i].id}
                vu={LUYEN[bai.i]}
                luu={bai.luyen[LUYEN[bai.i].id]}
                cuoi={bai.i === LUYEN.length - 1}
                chay={chay}
                onLuu={(l) => doi((b) => ({ luyen: { ...b.luyen, [LUYEN[bai.i].id]: l } }))}
                onXong={() => (bai.i < LUYEN.length - 1 ? doi((b) => ({ i: b.i + 1 })) : tiep())}
              />
            </>
          )}

          {bai.buoc === 'meo' && (
            <div className={css.mo}>
              <h2 tabIndex={-1}>Ba câu tự hỏi trước khi tin một đoạn mã</h2>
              <ol className={css.meo}>
                {MEO.map((m) => <li key={m.ten}><b>{m.ten}</b><span>{m.noi}</span></li>)}
              </ol>
              {sapToi === 'phieu' ? haiCauCuoi : <p>Giờ là bốn đoạn mã khác. Cách trả lời giống lần đầu.</p>}
              <button type="button" className={css.nutChinh} onClick={tiep}>{NUT_TIEP[sapToi]}</button>
            </div>
          )}

          {bai.buoc === 'phieu' && (
            <PhieuView
              bai={bai}
              onLamLai={() => setBai(taoMoi({ ma: bai.ma, lan: bai.lan + 1, lop: bai.lop, hoi: { hoc: bai.hoi.hoc, ai: bai.hoi.ai } }))}
              onNguoiKhac={() => setBai(taoMoi({ lop: bai.lop }))}
            />
          )}
        </div>

        <footer className={css.chan}>
          <Link href="/lo-trinh?kieu=du-an">Về lộ trình</Link>
          <Link href="/bat-loi-ai/tong-hop">Dành cho người tổ chức buổi thử</Link>
        </footer>
      </div>
    </main>
  );
}
