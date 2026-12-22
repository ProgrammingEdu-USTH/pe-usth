'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';

import CodeField from '@/components/code-input/CodeField';
import { insertText } from '@/components/code-input/use-code-typing';
import type { RunRequest, RunResult } from '@/components/python-studio/runner/types';
import { chuongTrinhThu, docKetQuaThu, maChamSua, type KetQuaThu } from '@/lib/bat-loi-ai/cham';
import { docDauVao, nhuGo, nhuPython } from '@/lib/bat-loi-ai/dau-vao';
import type { LuyenVu } from '@/lib/bat-loi-ai/phieu';
import type { GiaTriVao, VuLuyen } from '@/lib/bat-loi-ai/vu-viec';
import { INDENT } from '@/lib/code-typing';
import { keoVaoMan } from '@/lib/keo-vao-man';

import css from './bat-loi-ai.module.css';
import OVao from './OVao';
import TheVu, { KhoiMa } from './TheVu';

export type ChayPython = (y: Pick<RunRequest, 'code' | 'tests'>) => Promise<RunResult | null>;

/** Sau từng này lần thử hụt thì mở gợi ý, rồi mở luôn đáp án: kẹt mãi ở vụ đầu là bỏ cả buổi. */
const MO_GOI_Y = 1, MO_CA_MAU = 3, MO_CACH_SUA = 2;

const TRONG: LuyenVu = { timRa: false, thu: 0, suaDat: false, xemGiai: false, code: null };
/** Bộ chấm viết giá trị theo JSON; người học đang đọc Python. */
const nhuMayPython = (s: string) => s.replace(/\btrue\b/g, 'True').replace(/\bfalse\b/g, 'False').replace(/\bnull\b/g, 'None');

export default function VuLuyenView({ vu, luu, cuoi, chay, onLuu, onXong }: {
  vu: VuLuyen;
  luu: LuyenVu | undefined;
  cuoi: boolean;
  chay: ChayPython;
  onLuu: (l: LuyenVu) => void;
  onXong: () => void;
}) {
  const l = luu ?? TRONG;
  const [tho, setTho] = useState(nhuGo(vu.viDu[0].vao));
  const [ban, setBan] = useState(false);
  const [loi, setLoi] = useState('');
  const [thay, setThay] = useState<{ vao: GiaTriVao; kq: KetQuaThu } | null>(null);
  const [goiY, setGoiY] = useState(0);
  /** Đã qua bước tìm ca: tự tìm ra, hoặc xin xem ca mẫu. */
  const [quaTim, setQuaTim] = useState(l.timRa || l.suaDat || l.xemGiai);
  const [cham, setCham] = useState<RunResult | null>(null);
  const [soSua, setSoSua] = useState(0);
  const [code, setCode] = useState(l.code ?? vu.maAI);
  const kqRef = useRef<HTMLDivElement>(null);
  const chamRef = useRef<HTMLDivElement>(null);
  const oMa = useRef<HTMLTextAreaElement>(null);
  const xong = l.suaDat || l.xemGiai;

  /* Chỉ kéo sau một cú bấm: mở lại vụ đang dở thì để trang ở đầu. */
  useEffect(() => {
    if (thay || loi) keoVaoMan(kqRef.current, { canThay: 160 });
  }, [thay, loi]);
  useEffect(() => {
    if (cham) keoVaoMan(chamRef.current, { canThay: 200 });
  }, [cham, l.xemGiai]);

  const thu = async (vao: GiaTriVao, tuTim: boolean) => {
    if (ban) return;
    setBan(true);
    setLoi('');
    const r = await chay({ code: chuongTrinhThu([{ vu, vao }]), tests: [] });
    setBan(false);
    const kq = r && !r.error ? docKetQuaThu(r.output, 1)?.[0] : null;
    if (!kq) {
      setLoi(r?.error ?? 'Chưa chạy được, bạn bấm lại nhé.');
      return;
    }
    setThay({ vao, kq });
    if (kq.khac) {
      setQuaTim(true);
      if (tuTim) onLuu({ ...l, timRa: true, thu: l.thu + 1 });
    } else if (tuTim) onLuu({ ...l, thu: l.thu + 1 });
  };

  const guiThu = () => {
    const doc = docDauVao(tho, vu.thamSo);
    if (doc.ok) void thu(doc.giaTri, true);
  };

  const chamSua = async () => {
    if (ban) return;
    if (window.matchMedia('(pointer: coarse)').matches) oMa.current?.blur(); // bàn phím ảo che đúng ô kết quả
    setBan(true);
    const r = await chay({ code: maChamSua(vu, code), tests: vu.tests });
    setBan(false);
    if (!r) return;
    setCham(r);
    const dat = !r.error && r.tests.length === vu.tests.length && r.tests.every((t) => t.passed);
    if (!dat) setSoSua((n) => n + 1);
    onLuu({ ...l, code, suaDat: l.suaDat || dat });
  };

  const phim = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      void chamSua();
    } else if (e.key === 'Tab' && !e.shiftKey && e.target === oMa.current) {
      e.preventDefault(); // thụt dòng; Shift+Tab vẫn ra khỏi ô được
      insertText(oMa.current!, INDENT);
    }
  };

  const datCa = cham?.tests.filter((t) => t.passed).length ?? 0;

  return (
    <div className={css.hai}>
      <TheVu vu={vu} />
      <div className={css.phan}>
        <section aria-label="Tìm ca làm mã sai">
          <h3><i className={quaTim ? css.soXong : css.so}>{quaTim ? '✓' : 1}</i> Đoạn mã này có lỗi. Tìm một ca làm nó sai</h3>
          {!quaTim && (
            <OVao
              vu={vu}
              tho={tho}
              onTho={setTho}
              monChon={vu.monChon}
              onGui={guiThu}
              nut={<button type="submit" className={css.nutChay} disabled={ban || !docDauVao(tho, vu.thamSo).ok}>{ban ? 'Đang chạy…' : 'Chạy thử'}</button>}
            />
          )}
          <div ref={kqRef} aria-live="polite">
            {loi && <p className={css.loiGo}>{loi}</p>}
            {thay && (
              <div className={thay.kq.khac ? css.kqTrung : css.kqHut}>
                <code>{vu.ham}({nhuPython(thay.vao)})</code>
                <dl>
                  <div><dt>AI trả về</dt><dd>{thay.kq.ai}</dd></div>
                  <div><dt>Đáng lẽ là</dt><dd>{thay.kq.dung}</dd></div>
                </dl>
                <p>
                  {thay.kq.khac
                    ? l.timRa ? <b>Trúng rồi. Đây là bằng chứng đoạn mã sai.</b> : <b>Ca này làm đoạn mã sai.</b>
                    : 'Hai kết quả giống nhau, ca này chưa bắt được lỗi.'}
                </p>
              </div>
            )}
          </div>
          {!quaTim && l.thu >= MO_GOI_Y && (
            <div className={css.goiY}>
              {vu.goiY.slice(0, goiY).map((g) => <p key={g}>{g}</p>)}
              {goiY < vu.goiY.length && <button type="button" className={css.nutNhe} onClick={() => setGoiY(goiY + 1)}>{goiY ? 'Gợi ý thêm' : 'Cho mình một gợi ý'}</button>}
              {l.thu >= MO_CA_MAU && <button type="button" className={css.nutNhe} disabled={ban} onClick={() => void thu(vu.caHong!, false)}>Xem một ca làm nó sai</button>}
            </div>
          )}
        </section>

        {quaTim && (
          <section aria-label="Sửa đoạn mã">
            <h3><i className={xong ? css.soXong : css.so}>{xong ? '✓' : 2}</i> Sửa lại cho đúng</h3>
            <div className={css.khungSua} onKeyDown={phim}>
              <CodeField code={code} onChange={setCode} fieldRef={oMa} label={`Sửa hàm ${vu.ham}`} />
            </div>
            <div className={css.hangNut}>
              <button type="button" className={css.nutChay} disabled={ban} onClick={() => void chamSua()}>{ban ? 'Đang chạy…' : 'Chạy và chấm'}</button>
              <button type="button" className={css.nutNhe} disabled={ban} onClick={() => setCode(vu.maAI)}>Về mã của AI</button>
              {!xong && soSua >= MO_CACH_SUA && (
                <button type="button" className={css.nutNhe} onClick={() => onLuu({ ...l, code, xemGiai: true })}>Xem cách sửa</button>
              )}
            </div>
            <div ref={chamRef} aria-live="polite">
              {cham && (
                <div className={!cham.error && datCa === vu.tests.length ? css.kqTrung : css.kqHut}>
                  {cham.error ? (
                    <><b>Chương trình báo lỗi, chưa chấm được.</b><pre className={css.vet}>{cham.error}</pre></>
                  ) : (
                    <>
                      <b>{datCa}/{cham.tests.length} ca đạt</b>
                      <ul>
                        {cham.tests.map((t) => (
                          <li key={t.name}><span aria-hidden="true">{t.passed ? '✓' : '✗'}</span> {t.name}{t.passed ? '' : `: ${nhuMayPython(t.detail)}`}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              )}
              {xong && (
                <div className={css.giang}>
                  <p><b>Lỗi nằm ở đâu.</b> {vu.giang}</p>
                  {l.xemGiai && <KhoiMa ma={vu.maDung} nhan="Một cách sửa đúng" />}
                  <p><b>Mang theo.</b> {vu.baiHoc}</p>
                  <button type="button" className={css.nutChinh} onClick={onXong}>{cuoi ? 'Xong phần luyện' : 'Vụ tiếp theo'}</button>
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
