'use client';

import Link from 'next/link';
import { Fragment, useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';

import { PyodideRunner } from '@/components/python-studio/runner/pyodide-runner';
import type { RunResult } from '@/components/python-studio/runner/types';
import { PHAN_HOI_CHAM, type Chang, type DuAnLam } from '@/lib/du-an/bao-cao-doanh-thu';
import { changTiep, docTienDoLam, ghiTienDoLam } from '@/lib/du-an/tien-do';
import { keoVaoMan } from '@/lib/keo-vao-man';
import type { LessonTest } from '@/lib/studio-lesson';

import SnowCap from '@/components/snow/SnowCap';
import styles from './du-an.module.css';
// Phông của giao diện thiên văn; chỉ tải khi một luật của theme dùng tới họ phông đó.
import '@/components/dai-thien-van/phong-chu.css';

/** Văn bản đề dùng dấu huyền để đánh dấu mã: tách ra thành thẻ <code>. */
function ChuCoMa({ text }: { text: string }) {
  return (
    <>
      {text.split('`').map((doan, i) => (i % 2 ? <code key={i}>{doan}</code> : <Fragment key={i}>{doan}</Fragment>))}
    </>
  );
}

/** Mini project tự chấm: một file Python, mỗi chặng thêm một hàm, chấm ngay trong trình duyệt bằng bộ chạy của bài học. */
export default function DuAnLamView({ du }: { du: DuAnLam }) {
  const [code, setCode] = useState(du.khoiDau);
  const [xong, setXong] = useState<string[]>([]);
  const [mo, setMo] = useState(0);
  const [ketQua, setKetQua] = useState<Record<string, RunResult>>({});
  const [dangChay, setDangChay] = useState(false);
  const [trangThai, setTrangThai] = useState('');
  const [daNap, setDaNap] = useState(false);
  const [khongLuu, setKhongLuu] = useState(false);
  const runner = useRef<PyodideRunner | null>(null);
  const hop = useRef<HTMLTextAreaElement>(null);
  const deRef = useRef<HTMLElement>(null);
  const kqRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    /* Đọc sau khung hình đầu: máy chủ không thấy được `localStorage`. */
    const id = window.requestAnimationFrame(() => {
      const t = docTienDoLam(du);
      if (t.code) setCode(t.code);
      setXong(t.xong);
      setMo(changTiep(du, t.xong));
      setDaNap(true);
    });
    return () => window.cancelAnimationFrame(id);
  }, [du]);

  useEffect(() => {
    /* Nạp sẵn Python lúc mở trang: người học còn đọc đề trong lúc chờ. */
    const r = new PyodideRunner();
    runner.current = r;
    r.prewarm(du.packages);
    return () => {
      r.dispose();
      runner.current = null;
    };
  }, [du]);

  /* Ghi code sau 400 ms không gõ; nhưng chặng vừa xong và lúc rời trang thì ghi NGAY — nếu không, tải lại trong 400 ms
     đầu sẽ mất chặng vừa làm xong (spec du-an.spec.ts đã bắt được đúng lỗi này). */
  const moiNhat = useRef({ code, xong });
  useEffect(() => {
    moiNhat.current = { code, xong };
  });
  useEffect(() => {
    if (!daNap) return;
    const h = window.setTimeout(() => setKhongLuu(!ghiTienDoLam(du, moiNhat.current)), 400);
    return () => window.clearTimeout(h);
  }, [code, daNap, du]);
  useEffect(() => {
    if (!daNap) return;
    const ghi = () => ghiTienDoLam(du, moiNhat.current);
    window.addEventListener('pagehide', ghi);
    return () => window.removeEventListener('pagehide', ghi);
  }, [daNap, du]);
  useEffect(() => {
    if (daNap) setKhongLuu(!ghiTienDoLam(du, moiNhat.current));
  }, [xong, daNap, du]);

  const chang: Chang = du.chang[mo];
  const kq = ketQua[chang.id];

  /* Đề của chặng nằm hơn một màn phía trên nút "Chặng sau": đổi chặng mà không đưa đề vào màn thì điện thoại trông như
     nút hỏng. Focus vào tiêu đề để trình đọc màn hình đọc đúng chặng mới. */
  const chuyenChang = (i: number) => {
    setMo(i);
    window.requestAnimationFrame(() => {
      deRef.current?.querySelector('h2')?.focus({ preventScroll: true });
      keoVaoMan(deRef.current, { tuDau: true, canThay: 320 });
    });
  };
  /* Chấm xong thì đưa kết quả vào màn; `ketQua` chỉ đổi khi vừa chấm nên mở lại chặng cũ không bị giật. */
  useEffect(() => {
    keoVaoMan(kqRef.current, { tuDau: true, canThay: 200 });
  }, [ketQua]);

  const chay = useCallback(async () => {
    const r = runner.current;
    if (!r || dangChay) return;
    if (window.matchMedia('(pointer: coarse)').matches) hop.current?.blur(); // bàn phím ảo che đúng ô kết quả
    setDangChay(true);
    setTrangThai('Đang chạy và kiểm tra…');
    const res = await r.run(
      {
        code: `${code}\n\n\n${chang.noi}`,
        tests: chang.tests.map((t) => ({ name: t.name, input: t.input, expected: t.expected })) as LessonTest[],
        forbid: [],
        files: [],
        dataFiles: du.dataFiles,
        stdin: [],
        packages: du.packages,
      },
      setTrangThai,
    );
    setDangChay(false);
    setTrangThai('');
    if (!res) return;
    setKetQua((truoc) => ({ ...truoc, [chang.id]: res }));
    if (!res.error && res.tests.length === chang.tests.length && res.tests.every((t) => t.passed)) {
      setXong((truoc) => (truoc.includes(chang.id) ? truoc : [...truoc, chang.id]));
    }
  }, [chang, code, dangChay, du]);

  const phim = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      void chay();
    } else if (e.key === 'Tab' && !e.shiftKey) {
      /* Tab thụt lề thay vì nhảy focus; Esc rồi Tab vẫn đi tiếp được. */
      e.preventDefault();
      const el = e.currentTarget;
      const a = el.selectionStart, b = el.selectionEnd;
      setCode(`${code.slice(0, a)}    ${code.slice(b)}`);
      window.requestAnimationFrame(() => el.setSelectionRange(a + 4, a + 4));
    }
  };

  const hetChang = xong.length === du.chang.length;
  const datCa = kq ? kq.tests.filter((t) => t.passed).length : 0;

  return (
    // Ba dấu cho giao diện thiên văn: màn đợt 2, nền phòng đêm, bảng màu bản đồ.
    <div className={styles.khung} data-tv-surface="2" data-phong-dem="" data-lo-trinh="">
      <main className={styles.trang}>
        <div className={styles.mepGiay}><SnowCap inset={26} /></div>
        <div className={styles.giay}>
          <header className={styles.dau}>
            <Link className={styles.ve} href="/lo-trinh?kieu=du-an&da=bao-cao-doanh-thu">
              ← Về lộ trình
            </Link>
            <h1>{du.ten}</h1>
            <p>{du.moTa}</p>
            <p className={styles.tuKiem}>{PHAN_HOI_CHAM}</p>
            <div className={styles.tienDo} role="status">
              <b>
                {xong.length}/{du.chang.length} chặng
              </b>
              <span className={styles.thanh} aria-hidden="true">
                <i style={{ width: `${(100 * xong.length) / du.chang.length}%` }} />
              </span>
              {hetChang && <strong>✓ Hoàn thành project</strong>}
            </div>
            {khongLuu && <p className={styles.canhBao} role="status">Trình duyệt đang chặn lưu: code sẽ mất khi tải lại trang.</p>}
          </header>

          <div className={styles.luoi}>
            <nav className={styles.cacChang} aria-label="Các chặng">
              <ol>
                {du.chang.map((c, i) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      className={`${styles.nutChang} ${i === mo ? styles.dangMo : ''} ${xong.includes(c.id) ? styles.daXong : ''}`}
                      aria-current={i === mo ? 'step' : undefined}
                      aria-label={`Chặng ${i + 1}: ${c.ten}${xong.includes(c.id) ? ', đã xong' : ''}`}
                      onClick={() => chuyenChang(i)}
                    >
                      <span className={styles.so}>{xong.includes(c.id) ? '✓' : i + 1}</span>
                      <span>{c.ten}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </nav>

            <section ref={deRef} className={styles.chang} aria-label={`Chặng ${mo + 1}`}>
              <h2 tabIndex={-1}>
                <small>Chặng {mo + 1}/{du.chang.length}</small>
                {chang.ten}
              </h2>
              <p className={styles.cauChuyen}>{chang.cauChuyen}</p>
              <p className={styles.deBai}>
                <ChuCoMa text={chang.deBai} />
              </p>
              <pre className={styles.vidu} aria-label="Ví dụ">{chang.vidu}</pre>

              <details className={styles.phu}>
                <summary>Cách chấm chặng này ({chang.tests.length} ca)</summary>
                <p>
                  Khi bấm Chạy và chấm, đoạn dưới được nối vào cuối file của bạn rồi chạy từng ca. Nó gọi <code>{chang.ham}</code> nên hàm
                  của bạn phải đúng tên và chữ ký.
                </p>
                <pre>{chang.noi}</pre>
                <ul>
                  {chang.tests.map((t) => (
                    <li key={t.name}>
                      <b>{t.name}</b> · vào <code>{JSON.stringify(t.input)}</code>
                    </li>
                  ))}
                </ul>
              </details>
              <details className={styles.phu}>
                <summary>Gợi ý ({chang.goiY.length})</summary>
                <ul>
                  {chang.goiY.map((g, i) => (
                    <li key={i}>
                      <ChuCoMa text={g} />
                    </li>
                  ))}
                </ul>
              </details>

              <label className={styles.nhan} htmlFor="du-an-code">
                File <code>bao_cao.py</code> của bạn <small>(cả project, mỗi chặng thêm một hàm)</small>
              </label>
              <textarea
                id="du-an-code"
                ref={hop}
                className={styles.codeSoan}
                value={code}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                onChange={(e) => setCode(e.target.value)}
                onKeyDown={phim}
                rows={Math.min(34, Math.max(16, code.split('\n').length + 1))}
              />
              <div className={styles.thanhNut}>
                <button type="button" className={styles.nutChay} onClick={() => void chay()} disabled={dangChay || !daNap}>
                  {dangChay ? trangThai || 'Đang chạy…' : `Chạy và chấm chặng ${mo + 1} ▶`}
                </button>
                <button
                  type="button"
                  className={styles.nutPhu}
                  disabled={dangChay}
                  onClick={() => {
                    if (window.confirm('Đưa file về mã khởi đầu? Phần bạn đã viết sẽ mất.')) setCode(du.khoiDau);
                  }}
                >
                  Về mã khởi đầu
                </button>
                <span className={styles.phim}>Ctrl + Enter để chạy</span>
              </div>

              {kq && (
                <div ref={kqRef} className={styles.ketQua} role="region" aria-label="Kết quả chấm" aria-live="polite">
                  {kq.error ? (
                    <>
                      <p className={styles.sai}>
                        <b>Chương trình báo lỗi</b>, chưa chấm được ca nào.
                      </p>
                      <pre className={styles.loi}>{kq.error}</pre>
                    </>
                  ) : (
                    <p className={datCa === kq.tests.length ? styles.dung : styles.sai}>
                      <b>
                        {datCa}/{kq.tests.length} ca đạt
                      </b>
                      {datCa === kq.tests.length && xong.includes(chang.id) ? ' · chặng này đã xong ✓' : ''}
                    </p>
                  )}
                  <ul>
                    {kq.tests.map((t) => (
                      <li key={t.name} className={t.passed ? styles.dung : styles.sai}>
                        <span aria-hidden="true">{t.passed ? '✓' : '✗'}</span> <b>{t.name}</b>
                        {!t.passed && t.detail && <pre>{t.detail}</pre>}
                      </li>
                    ))}
                  </ul>
                  {kq.output && (
                    <details className={styles.phu}>
                      <summary>Thứ chương trình in ra</summary>
                      <pre>{kq.output}</pre>
                    </details>
                  )}
                </div>
              )}

              <div className={styles.dieuHuong}>
                <button type="button" className={styles.nutPhu} disabled={mo === 0} onClick={() => chuyenChang(mo - 1)}>
                  ← Chặng trước
                </button>
                <button type="button" className={styles.nutPhu} disabled={mo === du.chang.length - 1} onClick={() => chuyenChang(mo + 1)}>
                  Chặng sau →
                </button>
              </div>
              {hetChang && (
                <p className={styles.xong}>
                  <b>Bạn đã làm xong cả sáu chặng.</b> Quay lại <Link href="/lo-trinh?kieu=du-an&da=bao-cao-doanh-thu">lộ trình</Link> để chọn project khác.
                </p>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
