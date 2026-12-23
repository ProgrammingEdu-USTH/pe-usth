'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';

import CodeField from '@/components/code-input/CodeField';
import { insertText } from '@/components/code-input/use-code-typing';
import SnowCap from '@/components/snow/SnowCap';
import type { BaiDuAn } from '@/lib/du-an/bai-du-an';
import { TEN_BUOC } from '@/lib/du-an/goi-y-du-an';
import type { DuAnNho, HamDuAn } from '@/lib/du-an/nho';
import { docKetQua, docO, haiBen, loiGoi, maDeThu, nhacGo, noiLoi, yeuCau, type KetCham } from '@/lib/du-an/nho-cham';
import { TIEN_DO_MOI, buocCua, docTienDoNho, ghiTienDoNho, maCuaBuoc, type BuocNho, type KqHam, type TienDoNho } from '@/lib/du-an/nho-tien-do';
import { chuTuToken, khoMay, type Chu } from '@/lib/ho-so/kho';
import { disposeIdeRunner, loadIdeCode, loadIdeMaCu, saveIdeCode, saveIdeMaCu, warmIdeRunner } from '@/lib/ide-runner';
import { withInlineCode } from '@/lib/inline-code';
import { keoVaoMan } from '@/lib/keo-vao-man';
import { catMa } from '@/lib/ma-cu';
import { phienTrongMay } from '@/lib/so-nguoi-hoc';
import { thuTrongTrinhDuyet } from '@/lib/thu-hong/chay';
import type { KetQuaLuot } from '@/lib/thu-hong/kieu';

import TheGoiY from './TheGoiY';
import styles from './du-an.module.css';
import s from './du-an-nho.module.css';
import '@/components/dai-thien-van/phong-chu.css';

const NAP_HONG = { tieuDe: 'Chưa nạp được Python', ke: 'Kiểm tra mạng rồi bấm lại. Bài của bạn vẫn còn nguyên.' };
/** Hai bản mã khác nhau chỉ ở dấu cách cuối dòng hay dòng trống thì tính là chưa sửa gì. */
const gon = (ma: string) => ma.split('\n').map((d) => d.trimEnd()).filter(Boolean).join('\n');

/** Dự án nhỏ: tìm chỗ hỏng, sửa, viết thêm một hàm, rồi mang cả chương trình về Bàn thí nghiệm. Mỗi lúc một việc, một nút chính. */
export default function DuAnNhoView({ du, bai }: { du: DuAnNho; bai: BaiDuAn }) {
  const router = useRouter();
  const [t, setT] = useState<TienDoNho>(TIEN_DO_MOI);
  const [buoc, setBuoc] = useState<BuocNho>(1);
  const [sanSang, setSanSang] = useState(false);
  const [khongLuu, setKhongLuu] = useState(false);
  const chu = useRef<Chu>(null);
  const moiNhat = useRef<TienDoNho>(TIEN_DO_MOI);
  const sangIde = useRef(false);
  const dauRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    /* Đọc sau khung hình đầu: máy chủ không thấy được localStorage. */
    const id = window.requestAnimationFrame(() => {
      chu.current = chuTuToken(phienTrongMay().access);
      const luu = docTienDoNho(du, chu.current, khoMay());
      moiNhat.current = luu;
      setT(luu);
      setBuoc(buocCua(luu));
      setSanSang(true);
    });
    warmIdeRunner();
    return () => {
      window.cancelAnimationFrame(id);
      if (!sangIde.current) disposeIdeRunner(); // sang /ide thì giữ Python đã nạp, trang đó dùng tiếp
    };
  }, [du]);

  /* Ghi ngay trong lúc đổi, không hẹn giờ: tải lại trang giữa chừng không được làm mất bước vừa xong. */
  const doi = useCallback((sua: (truoc: TienDoNho) => TienDoNho) => {
    moiNhat.current = sua(moiNhat.current);
    setT(moiNhat.current);
    setKhongLuu(!ghiTienDoNho(du, moiNhat.current, chu.current, khoMay()));
  }, [du]);
  const doiHam = useCallback((i: 0 | 1, them: Partial<KqHam>) => doi((x) => {
    const ham: TienDoNho['ham'] = [...x.ham];
    ham[i] = { ...ham[i], ...them };
    return { ...x, ham };
  }), [doi]);

  const sang = (b: BuocNho) => {
    setBuoc(b);
    if (b > 1) doi((x) => ({ ...x, code: maCuaBuoc(du, x, b) }));
    window.requestAnimationFrame(() => {
      dauRef.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    });
  };
  const lamLai = () => {
    if (!window.confirm('Làm lại từ đầu? Mã bạn đã viết trong dự án này sẽ mất.')) return;
    doi(() => TIEN_DO_MOI);
    sang(1);
  };
  const moIde = () => {
    const cu = loadIdeCode();
    if (cu?.trim()) saveIdeMaCu(catMa(loadIdeMaCu(), cu));
    saveIdeCode(`${(t.code ?? '').trimEnd()}\n\n\n${du.chuongTrinh}\n`);
    sangIde.current = true;
    router.push('/ide');
  };

  return (
    <div className={styles.khung} data-tv-surface="2" data-phong-dem="" data-lo-trinh="">
      <main className={styles.trang}>
        <div className={`${styles.mepGiay} ${s.hep}`}><SnowCap inset={26} /></div>
        <div className={`${styles.giay} ${s.hep}`} data-buoc={sanSang ? buoc : undefined}>
          <header className={s.dau}>
            <Link className={styles.ve} href="/ide">← Về Bàn thí nghiệm</Link>
            <h1>{du.ten}</h1>
          </header>
          <h2 ref={dauRef} tabIndex={-1} className={s.buoc}>
            <small>Bước {buoc} trên 4</small>
            {TEN_BUOC[buoc - 1]}
          </h2>
          {khongLuu && <p className={styles.canhBao} role="status">Trình duyệt đang chặn lưu: bài sẽ mất khi tải lại trang.</p>}

          {buoc === 1 && (
            <TimChoHong
              du={du} sanSang={sanSang} daTim={t.hong !== null}
              onTim={(hong, giup) => doi((x) => ({ ...x, hong, ham: giup ? [{ ...x.ham[0], giup, luc: Date.now() }, x.ham[1]] : x.ham }))}
              onTiep={() => sang(2)}
            />
          )}
          {(buoc === 2 || buoc === 3) && (
            <VietHam
              key={buoc} du={du} i={buoc === 2 ? 0 : 1} t={t} bai={bai}
              onMa={(code) => doi((x) => ({ ...x, code }))}
              onHam={doiHam}
              onTiep={() => sang(buoc === 2 ? 3 : 4)}
            />
          )}
          {buoc === 4 && <Xong du={du} t={t} bai={bai} onMoIde={moIde} onLamLai={lamLai} onSua={() => setBuoc(3)} />}
        </div>
      </main>
    </div>
  );
}

type LuotGo = { goi: string; can: string; ra: KetQuaLuot; lech: boolean } | { nhac: string };

/** Bước 1: chưa cần biết viết mã. Gõ một đầu vào, xem mã ra gì, và đề bài cần gì. */
function TimChoHong({ du, sanSang, daTim, onTim, onTiep }: {
  du: DuAnNho;
  sanSang: boolean;
  daTim: boolean;
  onTim: (hong: [string, string], giup: boolean) => void;
  onTiep: () => void;
}) {
  const h = du.ham[0];
  const [chu, setChu] = useState(du.o.map((o) => o.san));
  const [dang, setDang] = useState(false);
  const [luot, setLuot] = useState<LuotGo | null>(null);
  const [soLanTruot, setSoLanTruot] = useState(0);
  const kqRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (luot) keoVaoMan(kqRef.current, { canThay: 260 });
  }, [luot]);

  const chay = async (viec: () => Promise<LuotGo>) => {
    if (dang) return;
    setDang(true);
    if (document.activeElement instanceof HTMLElement && window.matchMedia('(pointer: coarse)').matches) document.activeElement.blur(); // bàn phím ảo che kết quả
    try {
      setLuot(await viec());
    } catch {
      setLuot({ nhac: `${NAP_HONG.tieuDe}. ${NAP_HONG.ke}` });
    }
    setDang(false);
  };
  const thu = (e: FormEvent) => {
    e.preventDefault();
    void chay(async () => {
      const gia = du.o.map((o, i) => docO(o, chu[i]));
      const sai = gia.indexOf(null);
      if (sai >= 0) return { nhac: nhacGo(du.o[sai]) };
      const args = `[${gia.join(', ')}]`;
      const mot = async (ma: string) => {
        const kq = await thuTrongTrinhDuyet(ma, { doi: { ten: h.ten, vao: args, ra: '' } });
        if (kq.loai !== 'doi') throw new Error(kq.loai);
        return kq.ra;
      };
      const can = await mot(h.mau);
      if (can.loai !== 'ra') return { nhac: can.loai === 'tu-choi' ? can.nhan : nhacGo(du.o[0]) };
      const ra = await mot(h.coSan);
      const lech = ra.loai !== 'ra' || ra.gt !== can.gt;
      if (lech) onTim([args, can.gt], false);
      else setSoLanTruot((n) => n + 1);
      return { goi: loiGoi(h.ten, args), can: can.gt, ra, lech };
    });
  };
  const nhoMay = () => void chay(async () => {
    const k = docKetQua(h, await thuTrongTrinhDuyet(maDeThu(h, h.coSan), yeuCau(h, null)), null);
    if (k.loai !== 'lech') throw new Error(k.loai);
    onTim([k.args, k.can], true);
    return { ...k, lech: true };
  });

  return (
    <>
      <p className={s.ke}>{du.chuyen}</p>
      <form className={s.go} onSubmit={thu}>
        {du.o.map((o, i) => (
          <label key={o.nhan}>
            <span>{o.nhan}</span>
            <input
              className={s.oSo}
              value={chu[i]} inputMode={o.kieu === 'so' ? 'numeric' : 'text'} autoComplete="off" autoCorrect="off" spellCheck={false}
              enterKeyHint="go" onChange={(e) => setChu(chu.map((c, j) => (j === i ? e.target.value : c)))}
            />
          </label>
        ))}
        <button type="submit" className={daTim ? styles.nutPhu : styles.nutChay} disabled={dang || !sanSang}>{dang ? 'Đang chạy…' : 'Thử'}</button>
      </form>

      <div ref={kqRef} aria-live="polite">
        {luot && ('nhac' in luot ? (
          <p className={s.nhac}>{luot.nhac}</p>
        ) : luot.lech ? (
          <>
            <HaiBen goi={luot.goi} can={luot.can} ra={luot.ra} />
            <p className={s.tin}><b>Đây rồi, mã sai ở đầu vào này.</b> Giờ sửa mã cho nó ra đúng.</p>
          </>
        ) : (
          <p className={s.khop}>
            <code>{luot.goi}</code> ra <code>{haiBen(luot.can, luot.ra).ra}</code>, đúng như đề bài. Thử số khác xem.
          </p>
        ))}
        {daTim ? (
          <p className={s.nut}><button type="button" className={styles.nutChay} onClick={onTiep}>Sửa mã</button></p>
        ) : soLanTruot >= 2 && (
          <p className={s.nut}><button type="button" className={styles.nutPhu} disabled={dang} onClick={nhoMay}>Bí rồi, máy tìm giúp</button></p>
        )}
      </div>

      <details className={styles.phu}>
        <summary>Xem mã của hàm này</summary>
        <pre>{h.coSan}</pre>
      </details>
      <p className={s.nho}>Mã do nhóm Programming EDU soạn, chỗ hỏng được cài có chủ đích.</p>
    </>
  );
}

function HaiBen({ goi, can, ra }: { goi: string; can: string; ra: KetQuaLuot }) {
  const hai = haiBen(can, ra);
  const them = noiLoi(ra);
  return (
    <div className={s.haiBen}>
      <p>Với <code>{goi}</code></p>
      <dl>
        <div><dt>Đề bài cần</dt><dd>{hai.can}</dd></div>
        <div data-lech=""><dt>Mã ra</dt><dd>{hai.ra}</dd></div>
      </dl>
      {them && <p>{withInlineCode(them)}</p>}
    </div>
  );
}

/** Bước 2 và 3: cùng một màn, khác nhau ở chỗ hàm có sẵn mã sai hay còn để trống. */
function VietHam({ du, i, t, bai, onMa, onHam, onTiep }: {
  du: DuAnNho;
  i: 0 | 1;
  t: TienDoNho;
  bai: BaiDuAn;
  onMa: (ma: string) => void;
  onHam: (i: 0 | 1, them: Partial<KqHam>) => void;
  onTiep: () => void;
}) {
  const h = du.ham[i];
  const ma = maCuaBuoc(du, t, i === 0 ? 2 : 3);
  const [dang, setDang] = useState(false);
  const [ket, setKet] = useState<{ k: KetCham; h: HamDuAn; ma: string } | null>(null);
  const [soGoiY, setSoGoiY] = useState(0);
  const oRef = useRef<HTMLTextAreaElement>(null);
  const nutRef = useRef<HTMLButtonElement>(null);
  const kqRef = useRef<HTMLDivElement>(null);
  const goiYRef = useRef<HTMLDivElement>(null);
  /** Bản mã của lần thử trước: bấm lại mà chưa sửa gì thì không tính là thêm một lần sai. */
  const daThu = useRef(gon(maCuaBuoc(du, { ...t, code: i === 0 ? null : t.code }, i === 0 ? 2 : 3)));
  useEffect(() => {
    if (ket) keoVaoMan(kqRef.current, { canThay: 260 });
  }, [ket]);
  useEffect(() => {
    if (soGoiY) keoVaoMan(goiYRef.current, { canThay: 160 });
  }, [soGoiY]);

  const cham = async (ham: HamDuAn, ghim: TienDoNho['hong']) => docKetQua(ham, await thuTrongTrinhDuyet(maDeThu(ham, ma), yeuCau(ham, ghim)), ghim);
  const thu = async () => {
    if (dang) return;
    if (window.matchMedia('(pointer: coarse)').matches) oRef.current?.blur(); // bàn phím ảo che đúng ô kết quả
    setDang(true);
    try {
      let k = await cham(h, i === 0 ? t.hong : null);
      let cua: HamDuAn = h;
      const doiMa = gon(ma) !== daThu.current;
      daThu.current = gon(ma);
      if (k.loai === 'lech' && doiMa && !t.ham[i].xong) onHam(i, { truot: t.ham[i].truot + 1, luc: Date.now() });
      if (k.loai === 'dat' && i === 1) {
        /* Cả hai hàm nằm chung một ô, nên sửa hàm sau có thể làm hỏng hàm trước. */
        const truoc = await cham(du.ham[0], t.hong);
        if (truoc.loai !== 'dat') [k, cua] = [truoc, du.ham[0]];
      }
      if (k.loai === 'dat' && !t.ham[i].xong) onHam(i, { xong: true, luc: Date.now() });
      setKet({ k, h: cua, ma });
    } catch {
      setKet({ k: { loai: 'chua', ...NAP_HONG, dong: null }, h, ma });
    }
    setDang(false);
  };
  /** Tab thụt dòng như trong trình soạn thảo; Esc ra khỏi ô, để người chỉ dùng bàn phím không bị kẹt lại. */
  const phim = (e: KeyboardEvent) => {
    const o = oRef.current;
    if (!o || e.target !== o) return;
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void thu();
    else if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey) insertText(o, '    ');
    else if (e.key === 'Escape') nutRef.current?.focus();
    else return;
    e.preventDefault();
  };
  const moGoiY = () => {
    setSoGoiY((n) => n + 1);
    if (!t.ham[i].xong) onHam(i, { giup: true });
  };

  const k = ket?.k;
  const dat = k?.loai === 'dat' && ket?.ma === ma;
  const hetGoiY = soGoiY > h.goiY.length;
  const b = bai[h.bai];
  return (
    <>
      <p className={s.ke}><b>{withInlineCode(h.viec)}</b></p>
      <ul className={s.luat}>{h.luat.map((l) => <li key={l}>{withInlineCode(l)}</li>)}</ul>
      {i === 0 && t.hong && !ket && (
        <p className={s.tin}>Mã đang sai với <code>{loiGoi(h.ten, t.hong[0])}</code>: đề bài cần <code>{haiBen(t.hong[1], { loai: 'ra', gt: t.hong[1], in: '', trong: false }).can}</code>.</p>
      )}
      <div className={s.oMa} onKeyDown={phim}>
        <CodeField code={ma} onChange={onMa} fieldRef={oRef} label={`Mã của hàm ${h.ten}`} />
      </div>
      <p className={s.nut}>
        {!dat && <button ref={nutRef} type="button" className={styles.nutChay} disabled={dang} onClick={() => void thu()}>{dang ? 'Đang thử…' : 'Thử cho hỏng'}</button>}
        {dat && <button ref={nutRef} type="button" className={styles.nutChay} onClick={onTiep}>{i === 0 ? 'Viết thêm một hàm' : 'Chạy thử thành phẩm'}</button>}
        {!dat && !hetGoiY && (
          <button type="button" className={styles.nutPhu} onClick={moGoiY}>
            {soGoiY < h.goiY.length ? `Gợi ý ${soGoiY + 1} trên ${h.goiY.length}` : 'Xem một cách viết'}
          </button>
        )}
      </p>

      <div ref={kqRef} aria-live="polite" data-ket={k?.loai}>
        {k?.loai === 'dat' && (
          <p className={s.khop}><b>Máy đã so {k.so} đầu vào với đề bài, chưa thấy chỗ nào lệch.</b>{ket?.ma !== ma && ' Bạn vừa sửa mã, thử lại cho chắc.'}</p>
        )}
        {k?.loai === 'lech' && (
          <>
            {ket!.h !== h && <p className={s.tin}>Hàm <code>{ket!.h.ten}</code> lúc nãy đúng, giờ lại lệch.</p>}
            <HaiBen goi={k.goi} can={k.can} ra={k.ra} />
          </>
        )}
        {k?.loai === 'chua' && (
          <p className={s.nhac}><b>{withInlineCode(k.tieuDe)}.</b> {withInlineCode(k.ke)}</p>
        )}
      </div>

      {soGoiY > 0 && (
        <div ref={goiYRef} className={s.goiY}>
          <ol>{h.goiY.slice(0, soGoiY).map((g) => <li key={g}>{withInlineCode(g)}</li>)}</ol>
          {hetGoiY && (
            <>
              <p>Một cách viết. Đọc hiểu rồi tự gõ lại vào ô mã:</p>
              <pre>{h.cachViet}</pre>
            </>
          )}
        </div>
      )}
      {b && <p className={s.nho}>Quên cách viết? Xem lại bài <Link href={b.href}>{b.ten}</Link>. Mã ở đây được giữ trên máy này.</p>}
    </>
  );
}

const noiKet = (h: KqHam) => (h.giup ? 'làm được, có dùng trợ giúp' : h.truot ? `làm được sau ${h.truot} lần sửa` : 'tự làm được ngay');

function Xong({ du, t, bai, onMoIde, onLamLai, onSua }: {
  du: DuAnNho;
  t: TienDoNho;
  bai: BaiDuAn;
  onMoIde: () => void;
  onLamLai: () => void;
  onSua: () => void;
}) {
  return (
    <>
      <p className={s.ke}>Hai hàm của bạn giờ là một chương trình chạy được. {du.sanPham}.</p>
      <p className={s.nut}><button type="button" className={styles.nutChay} onClick={onMoIde}>Mở trong Bàn thí nghiệm</button></p>
      <ul className={s.luat}>
        {du.ham.map((h, i) => (
          <li key={h.ten}><code>{h.ten}</code>: {noiKet(t.ham[i])}. Hàm này luyện bài <Link href={bai[h.bai].href}>{bai[h.bai].ten}</Link>.</li>
        ))}
      </ul>
      <p className={s.nho}>Kết quả này chỉ lưu trên máy bạn, dùng để gợi ý bài tiếp theo.</p>
      <TheGoiY bai={bai} />
      <p className={s.nut}>
        <button type="button" className={styles.nutPhu} onClick={onSua}>Xem lại mã</button>
        <button type="button" className={styles.nutPhu} onClick={onLamLai}>Làm lại từ đầu</button>
      </p>
    </>
  );
}
