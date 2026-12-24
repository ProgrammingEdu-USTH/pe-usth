'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { preload } from 'react-dom';

import CodeField from '@/components/code-input/CodeField';
import CodeVisualizer, { type MonacoHandle } from '@/components/code-visualizer/CodeVisualizer';
import PageStyles from '@/components/PageStyles';
import TheGoiY from '@/components/du-an/TheGoiY';
import SiteHeader from '@/components/SiteHeader';
import SnowCap from '@/components/snow/SnowCap';
import SnowLayer from '@/components/snow/SnowLayer';
import BaoCao from '@/components/thu-hong/BaoCao';
import { useThuHong } from '@/components/thu-hong/useThuHong';
import {
  clearIdeCode,
  countdownSeconds,
  disposeIdeRunner,
  IDE_AUTOSAVE_DEBOUNCE_MS,
  IDE_OUTPUT_CAP_CHARS,
  IDE_RUN_TIMEOUT_MS,
  IdeRunnerError,
  docDauLa,
  ghiDauLa,
  type IdeCodeSource,
  loadIdeCode,
  loadIdeMaCu,
  needsLinkConfirm,
  type NhapIde,
  pickIdeOpeningCode,
  runInBrowser,
  saveIdeCode,
  saveIdeMaCu,
  stopInBrowser,
  warmIdeRunner,
} from '@/lib/ide-runner';
import type { BaiDuAn } from '@/lib/du-an/bai-du-an';
import { EDITOR_LOAD_TIMEOUT_MS, editorLoadPhase } from '@/lib/editor-load-gate';
import { dangKyGiaoDien, docGiaoDien } from '@/lib/giao-dien';
import { coDauLa, ideCodeHref, readIdeCodeFromHash, themDauLa } from '@/lib/ide-handoff';
import { canKeoKetQua } from '@/lib/ide-output-scroll';
import { keoVaoMan } from '@/lib/keo-vao-man';
import { giaiThichLoi } from '@/lib/loi-python';
import { catMa, gopMaCu, layMaCu } from '@/lib/ma-cu';
import { accessDangLuu, apiFetch } from '@/lib/api';
import { chayTrenMayChu, IDE_MAY_CHU_PYTHON, nenChayMayChu } from '@/lib/ide-may-chu';
import { dongDau, type MaVuong } from '@/lib/thu-hong/bai-vuong';
import { sachMa } from '@/lib/thu-hong/doan-ma';
import { coGiDeThu } from '@/lib/thu-hong/loi-noi';
import { dinhNghiaThemeThienVan, MONACO_THIEN_VAN_DEM, MONACO_THIEN_VAN_NGAY } from '@/lib/monaco-thien-van';

import { DEFAULT_CODE, IDE_EXAMPLES } from './examples';
import styles from './ide.module.css';

const MONACO_VS_PATH = '/monaco/v0.57.0/vs';

let monacoRejected = false;
const monacoRejectedListeners = new Set<() => void>();
function subscribeMonacoRejected(onChange: () => void) {
  monacoRejectedListeners.add(onChange);
  return () => {
    monacoRejectedListeners.delete(onChange);
  };
}
const getMonacoRejected = () => monacoRejected;
const getMonacoRejectedServer = () => false;

const Editor = dynamic(
  async () => {
    const mod = await import('@monaco-editor/react');
    preload(`${MONACO_VS_PATH}/editor/editor.main.css`, { as: 'style' });
    mod.loader.config({ paths: { vs: MONACO_VS_PATH } });
    mod.loader.init().catch(() => {
      monacoRejected = true;
      for (const notify of monacoRejectedListeners) notify();
    });
    return mod.default;
  },
  {
    ssr: false,
    loading: () => <div className={styles.editorLoading}>Đang tải trình soạn thảo…</div>,
  },
);

type RunResult = {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  outputTruncated: boolean;
  durationMs: number;
  queuedMs?: number;
  cutBy?: 'timeout' | 'user';
  chayO?: 'may-chu' | 'trinh-duyet';
  ghiChu?: string;
  choNhap?: boolean;
};

type LanHoi = { ma: string; nhap: NhapIde };

type RunState =
  | { status: 'idle' }
  | {
      status: 'running';
      canStop: boolean;
      startedAt: number;
      mayChu?: boolean;
      dangTai?: boolean;
      truoc?: RunResult;
    }
  | { status: 'done'; result: RunResult; lan?: LanHoi; ma?: string }
  | {
      status: 'error';
      kind: 'unavailable' | 'other';
      message: string;
      detail?: string;
    };

function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}
const getDark = () => document.body.classList.contains('dark');
const getDarkServer = () => false;

function subscribeHydrated() {
  return () => {};
}
const getHydrated = () => true;
const getHydratedServer = () => false;

const TOUCH = '(pointer: coarse)';
function subscribeTouch(onChange: () => void) {
  const query = window.matchMedia(TOUCH);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}
const getTouch = () => window.matchMedia(TOUCH).matches;
const getTouchServer = () => false;

const MAX_SHOWN_CHARS = 200_000;

function clip(text: string): { text: string; clipped: boolean } {
  return text.length > MAX_SHOWN_CHARS
    ? { text: text.slice(0, MAX_SHOWN_CHARS), clipped: true }
    : { text, clipped: false };
}

const ERROR_TITLES: Record<Extract<RunState, { status: 'error' }>['kind'], string> = {
  unavailable: 'Chưa chạy được Python trong trình duyệt',
  other: 'Lỗi',
};

function initialOpening(): { code: string; source: IdeCodeSource; la: boolean; maCu: string[] } {
  if (typeof window === 'undefined') return { code: DEFAULT_CODE, source: 'default', la: false, maCu: [] };
  const luu = loadIdeCode();
  const daLuu = luu === null ? null : docDauLa(luu);
  const mo = pickIdeOpeningCode({
    hashCode: readIdeCodeFromHash(window.location.hash),
    savedCode: daLuu?.ma,
    defaultCode: DEFAULT_CODE,
  });
  const daTin = daLuu !== null && !daLuu.la && daLuu.ma === mo.code;
  const la = mo.source === 'hash'
    ? !daTin && (needsLinkConfirm(mo.source) || coDauLa(window.location.hash))
    : mo.source === 'autosave' && daLuu!.la;
  const cu = loadIdeMaCu();
  const them = mo.source === 'hash' && laMaCuaToi(daLuu?.ma) ? catMa(cu, luu!) : cu;
  return { ...mo, la, maCu: them.filter((m) => m !== ghiDauLa(mo.code, la)) };
}

function ghiVaoDiaChi(ma: string, la: boolean) {
  const href = ideCodeHref(ma);
  if (href) window.history.replaceState(null, '', la ? themDauLa(href) : href);
}

const laMaCuaToi = (ma: string | null | undefined): ma is string =>
  Boolean(ma?.trim()) && ma !== DEFAULT_CODE && !IDE_EXAMPLES.some((v) => v.code === ma);

export default function IdeClient({ bai }: { bai: BaiDuAn }) {
  const [opening] = useState(initialOpening);
  const [code, setCode] = useState(opening.code);
  const [state, setState] = useState<RunState>({ status: 'idle' });
  const dark = useSyncExternalStore(subscribeTheme, getDark, getDarkServer);
  const thienVan = useSyncExternalStore(dangKyGiaoDien, () => docGiaoDien() === 'thien-van', () => false);
  const codeRef = useRef(code);
  const updateCode = useCallback((chu: string) => {
    const next = chu.length > codeRef.current.length + 8 ? sachMa(chu) : chu;
    codeRef.current = next;
    setCode(next);
  }, []);

  const layMa = useCallback(() => codeRef.current, []);
  const thuHong = useThuHong(layMa);
  const { quen: quenThu, dong: dongThu, thu: thuCho } = thuHong;
  const dangThu = thuHong.trang.status === 'dang';
  const moBuocRef = useRef<((ma: string, dauVao: string) => void) | null>(null);

  const running = state.status === 'running';
  const canStop = state.status === 'running' && state.canStop;
  const runStartedAt = state.status === 'running' ? state.startedAt : 0;
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const bamLucRef = useRef(-Infinity);
  const laBamDup = useCallback(() => performance.now() - bamLucRef.current < 500, []);
  const mayChuRef = useRef<AbortController | null>(null);
  const outputRef = useRef<HTMLElement | null>(null);
  const keoKetQuaRef = useRef(false);
  const monacoRef = useRef<MonacoHandle | null>(null);
  const [visualizeSlot, setVisualizeSlot] = useState<HTMLSpanElement | null>(null);

  const hydrated = useSyncExternalStore(subscribeHydrated, getHydrated, getHydratedServer);
  const [restoreDismissed, setRestoreDismissed] = useState(false);

  const [maLa, setMaLa] = useState(opening.la);
  const askLink = hydrated && maLa;
  const restored = hydrated && !maLa && opening.source === 'autosave' && !restoreDismissed;
  const maLaRef = useRef(maLa);
  const datMaLa = useCallback((la: boolean) => {
    maLaRef.current = la;
    setMaLa(la);
  }, []);

  const [maCu, setMaCu] = useState(opening.maCu);
  const maCuRef = useRef(maCu);
  const datMaCu = useCallback((ds: string[]) => {
    maCuRef.current = ds;
    setMaCu(ds);
    saveIdeMaCu(ds);
  }, []);
  useEffect(() => {
    if (opening.source === 'hash' && opening.maCu.length) saveIdeMaCu(opening.maCu);
  }, [opening]);

  const tuLinkRef = useRef(opening.source === 'hash');
  const daGhiLinkRef = useRef(false);
  const maDangGiu = useCallback(
    () => (laMaCuaToi(codeRef.current) ? ghiDauLa(codeRef.current, maLaRef.current) : null),
    [],
  );
  const thayMa = useCallback((moi: string, ds: string[]) => {
    const { ma, la } = docDauLa(moi);
    datMaCu(ds.filter((m) => m !== moi));
    if (tuLinkRef.current) {
      tuLinkRef.current = false;
      window.history.replaceState(null, '', window.location.pathname);
    }
    if (maLaRef.current || la) monacoRef.current?.editor.setValue(ma);
    datMaLa(la);
    updateCode(ma);
    quenThu();
  }, [datMaCu, datMaLa, quenThu, updateCode]);
  const moViDu = useCallback((ma: string) => {
    const ds = gopMaCu(loadIdeMaCu(), maCuRef.current);
    const dang = maDangGiu();
    thayMa(ma, dang === null ? ds : catMa(ds, dang));
  }, [maDangGiu, thayMa]);
  const [tuBai, setTuBai] = useState<MaVuong | null>(null);
  const thuMaVuong = useCallback((m: MaVuong) => {
    moViDu(m.code);
    setTuBai(m);
    void thuCho();
  }, [moViDu, thuCho]);
  const layLai = useCallback(() => {
    if (laBamDup()) return;
    bamLucRef.current = performance.now();
    const cu = layMaCu(gopMaCu(loadIdeMaCu(), maCuRef.current), maDangGiu());
    if (cu) thayMa(cu.ma, cu.conLai);
  }, [laBamDup, maDangGiu, thayMa]);
  const boMaCu = useCallback(() => {
    const cuaTheKhac = loadIdeMaCu().filter((m) => !maCuRef.current.includes(m));
    datMaCu([]);
    saveIdeMaCu(cuaTheKhac);
  }, [datMaCu]);

  const luu = useCallback((ma: string) => {
    if (tuLinkRef.current) {
      if (ma === opening.code && !daGhiLinkRef.current) return;
      daGhiLinkRef.current = true;
      if (window.location.pathname === '/ide') ghiVaoDiaChi(ma, maLaRef.current);
    }
    saveIdeCode(ghiDauLa(ma, maLaRef.current));
  }, [opening]);
  useEffect(() => {
    const hen = setTimeout(() => luu(code), IDE_AUTOSAVE_DEBOUNCE_MS);
    return () => clearTimeout(hen);
  }, [code, luu]);

  useEffect(() => {
    const luuNgay = () => luu(codeRef.current);
    window.addEventListener('pagehide', luuNgay);
    return () => {
      window.removeEventListener('pagehide', luuNgay);
      luuNgay();
    };
  }, [luu]);

  const dungViDuMacDinh = useCallback(() => {
    moViDu(DEFAULT_CODE);
    clearIdeCode();
    setRestoreDismissed(true);
  }, [moViDu]);

  const [editorMounted, setEditorMounted] = useState(false);
  const monacoLoaderRejected = useSyncExternalStore(
    subscribeMonacoRejected,
    getMonacoRejected,
    getMonacoRejectedServer,
  );
  const touch = useSyncExternalStore(subscribeTouch, getTouch, getTouchServer);
  const touchFieldRef = useRef<HTMLTextAreaElement>(null);
  const editorReady = editorMounted || (hydrated && touch);
  const editorStartedAtRef = useRef(0);
  const [editorElapsedMs, setEditorElapsedMs] = useState(0);
  useEffect(() => {
    if (editorReady) return;
    editorStartedAtRef.current = performance.now();
    let timer: ReturnType<typeof setTimeout>;
    const dem = () => {
      const troi = performance.now() - editorStartedAtRef.current;
      setEditorElapsedMs(troi);
      if (troi < EDITOR_LOAD_TIMEOUT_MS) {
        timer = setTimeout(dem, EDITOR_LOAD_TIMEOUT_MS - troi);
      }
    };
    timer = setTimeout(dem, EDITOR_LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [editorReady]);

  const editorPhase = editorLoadPhase({
    mounted: editorReady,
    rejected: monacoLoaderRejected,
    elapsedMs: editorElapsedMs,
  });

  const retryEditor = useCallback(() => {
    ghiVaoDiaChi(codeRef.current, maLaRef.current);
    window.location.reload();
  }, []);

  const run = useCallback(async (tiep?: LanHoi & { truoc: RunResult }) => {
    if (abortRef.current) return;
    if (maLaRef.current) return;
    const ma = tiep?.ma ?? codeRef.current;
    const nhap = tiep?.nhap ?? { dong: [], hat: Math.floor(Math.random() * 2 ** 31), het: false };
    dongThu();
    if (!tiep) touchFieldRef.current?.blur();
    const controller = new AbortController();
    abortRef.current = controller;
    bamLucRef.current = performance.now();
    if (!tiep) keoKetQuaRef.current = true;
    setSecondsLeft(null);
    const diMayChu = !/\binput\s*\(/.test(ma) && nenChayMayChu(accessDangLuu());
    setState({ status: 'running', canStop: true, startedAt: performance.now(), mayChu: diMayChu });
    try {
      let ghiChu: string | undefined;
      if (diMayChu) {
        const may = new AbortController();
        mayChuRef.current = may;
        const t0 = performance.now();
        const r = await chayTrenMayChu(ma, { fetcher: apiFetch, signal: may.signal });
        mayChuRef.current = null;
        if (controller.signal.aborted) return;
        if (r.kind === 'ok') {
          setState({ status: 'done', result: { ...r.result, chayO: 'may-chu' }, ma });
          return;
        }
        if (r.kind === 'dung') {
          setState({
            status: 'done',
            result: {
              stdout: '',
              stderr: '',
              exitCode: null,
              timedOut: true,
              outputTruncated: false,
              durationMs: performance.now() - t0,
              cutBy: 'user',
              chayO: 'may-chu',
            },
          });
          return;
        }
        ghiChu = r.ghiChu;
      }
      setState({ status: 'running', canStop: true, startedAt: performance.now(), dangTai: true, truoc: tiep?.truoc });
      const result = await runInBrowser(ma, () => {
        if (controller.signal.aborted) return;
        setSecondsLeft(null);
        setState({ status: 'running', canStop: true, startedAt: performance.now(), truoc: tiep?.truoc });
      }, nhap);
      if (!controller.signal.aborted) setState({ status: 'done', result: { ...result, chayO: 'trinh-duyet', ghiChu }, lan: { ma, nhap } });
    } catch (e) {
      if (!controller.signal.aborted) {
        setState({
          status: 'error',
          kind: 'unavailable',
          message: e instanceof IdeRunnerError && e.taiCham
            ? 'Tải Python đứng quá lâu nên đã dừng chờ. Mã của bạn chưa chạy. Kiểm tra mạng rồi bấm Chạy lại.'
            : 'Không khởi động được Python trong trình duyệt. Thử tải lại trang; '
              + 'nếu vẫn vậy, trình duyệt có thể đang chặn Web Worker.',
          detail: e instanceof Error ? e.message : String(e),
        });
      }
    } finally {
      abortRef.current = null;
    }
  }, [dongThu]);

  const traLoi = useCallback((dong: string) => {
    if (state.status !== 'done' || !state.lan) return;
    const { ma, nhap } = state.lan;
    void run({ ma, nhap: { ...nhap, dong: [...nhap.dong, dong] }, truoc: state.result });
  }, [run, state]);
  const thoiHoi = useCallback(() => {
    setState((cu) => (cu.status === 'done'
      ? { status: 'done', result: { ...cu.result, choNhap: false, ghiChu: 'Bạn đã dừng chương trình ở câu hỏi này.' } }
      : cu));
  }, []);

  const toiDong = useCallback((dong: number | null) => {
    const o = touchFieldRef.current;
    const may = monacoRef.current?.editor;
    if (o) {
      const dau = dong === null ? o.value.length : o.value.split('\n').slice(0, dong - 1).join('\n').length + (dong > 1 ? 1 : 0);
      o.focus();
      o.setSelectionRange(dau, dau);
      keoVaoMan(o, { tuDau: true });
    } else if (may) {
      if (dong !== null) {
        may.setPosition({ lineNumber: dong, column: (may.getModel()?.getLineFirstNonWhitespaceColumn(dong) ?? 1) || 1 });
        may.revealLineInCenterIfOutsideViewport(dong);
      }
      may.focus();
    }
  }, []);

  useEffect(() => {
    if (!keoKetQuaRef.current) return;
    if (state.status !== 'done' && state.status !== 'error') return;
    keoKetQuaRef.current = false;
    const el = outputRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (!canKeoKetQua(r.top, r.bottom, window.innerHeight)) return;
    const giamChuyenDong = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ block: 'nearest', behavior: giamChuyenDong ? 'auto' : 'smooth' });
  }, [state]);

  const stop = useCallback(() => {
    if (laBamDup()) return;
    if (mayChuRef.current) mayChuRef.current.abort();
    else stopInBrowser();
  }, [laBamDup]);

  const tinVaChay = useCallback(() => {
    if (laBamDup()) return;
    datMaLa(false);
    if (loadIdeCode() === ghiDauLa(codeRef.current, true)) saveIdeCode(codeRef.current);
    void run();
  }, [datMaLa, laBamDup, run]);

  useEffect(() => {
    if (!canStop) return;
    const dem = () => setSecondsLeft(countdownSeconds(performance.now() - runStartedAt));
    const nhip = setInterval(dem, 250);
    return () => clearInterval(nhip);
  }, [canStop, runStartedAt]);
  const demNguoc = canStop && !(state.status === 'running' && (state.mayChu || state.dangTai)) ? secondsLeft : null;

  useEffect(() => () => abortRef.current?.abort(), []);

  const editorSettled = editorPhase !== 'loading';
  useEffect(() => {
    if (editorSettled) warmIdeRunner();
  }, [editorSettled]);
  useEffect(() => disposeIdeRunner, []);

  return (
    <>
      <PageStyles hrefs={['/static/css/edu-theme.css']} />
      <div className={styles.page} data-tv-surface="">
        <SnowLayer tone="trang" avoid={`.${styles.title}, header a`} />
        <SiteHeader />
        <main className={styles.main}>
          <div className={styles.toolbar}>
            <h1 className={styles.title}>Python IDE</h1>
            <div className={styles.actions}>
              <label className={styles.exampleLabel}>
                <span className={styles.srOnly}>Mở một ví dụ</span>
                <select
                  className={styles.select}
                  value=""
                  onChange={(e) => {
                    const ex = IDE_EXAMPLES.find((x) => x.id === e.target.value);
                    if (ex) moViDu(ex.code);
                  }}
                >
                  <option value="">Mở một ví dụ…</option>
                  {IDE_EXAMPLES.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.label}
                    </option>
                  ))}
                </select>
              </label>
              <span ref={setVisualizeSlot} className={styles.visualizeSlot} />
              <button
                type="button"
                className={styles.thuHong}
                onClick={() => void thuCho()}
                disabled={running || dangThu || askLink}
                title={askLink
                  ? 'Xác nhận đoạn mã đến từ link ở bên dưới trước khi chạy'
                  : 'Máy tự thay đầu vào hàng trăm lần để tìm chỗ chương trình hỏng'}
              >
                {dangThu ? 'Đang thử…' : 'Thử cho hỏng'}
              </button>
              {demNguoc !== null && (
                <span className={styles.countdown} aria-hidden="true">
                  tự dừng sau {demNguoc} s
                </span>
              )}
              <button
                type="button"
                className={canStop ? styles.stop : styles.run}
                onClick={canStop ? stop : () => void run()}
                disabled={running ? !canStop : askLink || dangThu}
                title={askLink && !running ? 'Xác nhận đoạn mã đến từ link ở bên dưới trước khi chạy' : undefined}
              >
                {canStop ? '■ Dừng' : running ? 'Đang chạy…' : '▶ Chạy'}
                {!running && <kbd className={styles.kbd}>Ctrl+Enter</kbd>}
              </button>
            </div>
          </div>

          {askLink && (
            <div className={styles.restored} role="status">
              <span>
                Đoạn mã này đến từ một đường link, và nó sẽ chạy ngay trong trình duyệt của
                bạn. Chỉ chạy nếu bạn tin nơi gửi link.
              </span>
              <button
                type="button"
                className={styles.restoredAction}
                onClick={tinVaChay}
                disabled={running}
              >
                Tôi tin đoạn mã này — cho chạy
              </button>
            </div>
          )}
          {restored && maCu.length === 0 && (
            <div className={styles.restored} role="status">
              <span>
                Đã khôi phục đoạn mã bạn gõ lần trước trên máy này. Bản tự lưu nằm trong trình
                duyệt của bạn, không gửi lên máy chủ.
              </span>
              <button type="button" className={styles.restoredAction} onClick={dungViDuMacDinh}>
                Dùng ví dụ mặc định
              </button>
              <button
                type="button"
                className={styles.restoredClose}
                onClick={() => setRestoreDismissed(true)}
                aria-label="Ẩn thông báo khôi phục"
              >
                ✕
              </button>
            </div>
          )}

          {hydrated && maCu.length > 0 && (
            <div className={styles.restored} role="status">
              <span>Vẫn còn {maCu.length > 1 ? `${maCu.length} ` : ''}đoạn mã trước đó.</span>
              <button type="button" className={styles.restoredAction} onClick={layLai}>
                Lấy lại mã trước đó
              </button>
              <button
                type="button"
                className={styles.restoredClose}
                onClick={boMaCu}
                aria-label="Bỏ đoạn mã trước đó"
              >
                ✕
              </button>
            </div>
          )}

          <div className={styles.split}>
            <SnowCap className={styles.muTrai} height={14} inset={6} />
            <SnowCap className={styles.muPhai} height={14} inset={6} shift={340} />
            <section
              className={touch ? `${styles.editorPane} ${styles.touchPane}` : styles.editorPane}
              aria-label="Trình soạn thảo mã Python"
            >
              <div className={styles.paneHead} aria-hidden="true">main.py</div>
              <div className={styles.editorBody}>
              {editorPhase === 'loading' && (
                <div className={styles.xemTruoc}>
                  <pre aria-label="Mã đang mở (chỉ đọc)">{code}</pre>
                  <p>Đang tải trình soạn thảo… Bấm “Chạy” được ngay.</p>
                </div>
              )}
              {editorPhase === 'failed' ? (
                <PlainEditor code={code} onChange={updateCode} onRun={() => run()} onRetry={retryEditor} />
              ) : touch ? (
                <CodeField code={code} onChange={updateCode} fieldRef={touchFieldRef} label="Mã Python" />
              ) : hydrated && (
                <Editor
                  height="100%"
                  language="python"
                  theme={thienVan ? (dark ? MONACO_THIEN_VAN_DEM : MONACO_THIEN_VAN_NGAY) : dark ? 'vs-dark' : 'light'}
                  beforeMount={dinhNghiaThemeThienVan}
                  value={code}
                  onChange={(v) => updateCode(v ?? '')}
                  onMount={(editor, monaco) => {
                    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => void run());
                    monacoRef.current = { editor, monaco };
                    setEditorMounted(true);
                  }}
                  options={{
                    minimap: { enabled: false },
                    fontSize: 15,
                    lineHeight: 24,
                    tabSize: 4,
                    insertSpaces: true,
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                  }}
                />
              )}
              </div>
            </section>

            <section
              ref={outputRef}
              className={styles.outputPane}
              aria-label="Kết quả"
              aria-live="polite"
              aria-busy={running || dangThu}
              data-trong={(thuHong.trang.status === 'dong' && state.status === 'idle') || undefined}
            >
              <div className={styles.paneHead} aria-hidden="true">Kết quả</div>
              <div className={styles.outputBody} data-ca-khoi={thuHong.trang.status !== 'dong' || undefined}>
                {thuHong.trang.status === 'dong' ? (
                  <>
                    <Output
                      state={state}
                      onTraLoi={traLoi}
                      onThoiHoi={thoiHoi}
                      onToiDong={toiDong}
                      onThu={askLink ? undefined : () => void thuCho()}
                    />
                    {state.status === 'idle' && <TheGoiY bai={bai} onThuMa={askLink ? undefined : thuMaVuong} />}
                  </>
                ) : (
                  <BaoCao
                    thu={thuHong}
                    code={code}
                    onSuaDong={toiDong}
                    onXemBuoc={(ma, dauVao) => moBuocRef.current?.(ma, dauVao)}
                    deBai={tuBai && code.startsWith(dongDau(tuBai.no)) ? tuBai : null}
                  />
                )}
              </div>
            </section>
          </div>

          <CodeVisualizer codeRef={codeRef} editorRef={monacoRef} triggerHost={visualizeSlot} showSource={touch} locked={askLink || dangThu} moRef={moBuocRef} />
        </main>
      </div>
    </>
  );
}

function ChoGo({ cauHoi, onTraLoi, onThoi }: { cauHoi: string; onTraLoi: (dong: string) => void; onThoi: () => void }) {
  const [dong, setDong] = useState('');
  const oRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    oRef.current?.focus({ preventScroll: true });
    keoVaoMan(oRef.current?.form ?? null, { canThay: 120 });
  }, []);
  const gui = (e: FormEvent) => {
    e.preventDefault();
    onTraLoi(dong);
  };
  return (
    <form className={styles.choGo} onSubmit={gui}>
      <label className={styles.choGoDong}>
        <span className={styles.choGoHoi}>{cauHoi || <span className={styles.srOnly}>Chương trình đang chờ bạn gõ</span>}</span>
        <input
          ref={oRef}
          className={styles.goInput}
          value={dong}
          onChange={(e) => setDong(e.target.value)}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="send"
        />
      </label>
      <p className={styles.hint}>
        Chương trình đang chờ bạn gõ. Gõ xong bấm Enter.
        <button type="submit" className={styles.choGoNut}>Gửi</button>
        <button type="button" className={styles.choGoNut} onClick={onThoi}>Dừng chương trình</button>
      </p>
    </form>
  );
}

function Output({ state, onTraLoi, onThoiHoi, onToiDong, onThu }: {
  state: RunState;
  onTraLoi: (dong: string) => void;
  onThoiHoi: () => void;
  onToiDong: (dong: number) => void;
  onThu?: () => void;
}) {
  if (state.status === 'idle')
    return (
      <>
        <p className={styles.hint}>Bấm “Chạy” để xem kết quả ở đây.</p>
        <p className={styles.hint}>
          Rồi bấm “Thử cho hỏng”: máy tự thay đầu vào hàng trăm lần để tìm chỗ chương trình của bạn hỏng.
        </p>
      </>
    );

  if (state.status === 'running' && state.truoc)
    return <pre className={styles.stdout}>{clip(state.truoc.stdout).text}</pre>;

  if (state.status === 'running')
    return (
      <p className={styles.hint}>
        <span className={styles.spinner} aria-hidden="true" /> Đang chạy trong sandbox…
        {state.canStop
          && ` Chương trình không tự kết thúc trong ${IDE_RUN_TIMEOUT_MS / 1000} giây sẽ bị cắt;`
            + ' bấm “■ Dừng” để cắt ngay.'}
      </p>
    );

  if (state.status === 'error') {
    const infra = state.kind === 'unavailable';
    return (
      <div className={`${styles.notice} ${infra ? styles.noticeWarn : styles.noticeError}`} role="alert">
        <strong>
          {ERROR_TITLES[state.kind]}
        </strong>
        <p>{state.message}</p>
        {state.detail && (
          <details className={styles.detail}>
            <summary>Chi tiết kỹ thuật</summary>
            <pre className={styles.detailBody}>{state.detail}</pre>
          </details>
        )}
      </div>
    );
  }

  const { result } = state;
  const out = clip(result.stdout);
  const err = clip(result.stderr);
  const ranOk = !result.timedOut && !result.outputTruncated;
  if (result.choNhap) {
    const chu = out.text.replace(/\n$/, '');
    const cat = chu.lastIndexOf('\n') + 1;
    return (
      <>
        {cat > 0 && <pre className={styles.stdout}>{chu.slice(0, cat - 1)}</pre>}
        <ChoGo key={state.lan?.nhap.dong.length} cauHoi={chu.slice(cat)} onTraLoi={onTraLoi} onThoi={onThoiHoi} />
        {err.text && <pre className={styles.stderr}>{err.text}</pre>}
      </>
    );
  }
  const loi = giaiThichLoi(result.stderr);
  return (
    <>
      <div className={styles.meta}>
        <span>Thời gian chạy: {(result.durationMs / 1000).toFixed(2)} s</span>
        {result.chayO === 'may-chu' && <span data-chay-o="may-chu">Chạy trên máy chủ · Python {IDE_MAY_CHU_PYTHON}</span>}
        {(result.queuedMs ?? 0) > 0 && (
          <span>Chờ hàng đợi: {((result.queuedMs ?? 0) / 1000).toFixed(1)} s</span>
        )}
        {ranOk && (
          <span className={result.exitCode === 0 ? styles.ok : styles.fail}>Mã thoát: {result.exitCode}</span>
        )}
      </div>

      {result.ghiChu && <p className={styles.hint}>{result.ghiChu}</p>}
      {loi && (
        <div className={`${styles.notice} ${styles.noticeError}`}>
          <strong>{loi.ten}{loi.dong !== null && ` ở dòng ${loi.dong}`}</strong>
          <p>{loi.cau}</p>
          {loi.dong !== null && (
            <button type="button" className={styles.choGoNut} onClick={() => onToiDong(loi.dong!)}>Tới dòng {loi.dong}</button>
          )}
        </div>
      )}
      <CutNotice result={result} />
      {result.exitCode === 137 && (
        <div className={`${styles.notice} ${styles.noticeWarn}`}>
          Chương trình bị dừng vì dùng quá giới hạn bộ nhớ — mã thoát 137.
        </div>
      )}
      {result.outputTruncated && (
        <div className={`${styles.notice} ${styles.noticeWarn}`}>
          {result.cutBy || result.chayO
            ? `Đầu ra quá dài nên chỉ giữ ${IDE_OUTPUT_CAP_CHARS.toLocaleString('vi-VN')} ký tự đầu của mỗi luồng.`
            : 'Đầu ra vượt 1 MB nên bị cắt và chương trình đã bị dừng.'}
        </div>
      )}

      {out.text && <pre className={styles.stdout}>{out.text}</pre>}
      {err.text && <pre className={styles.stderr}>{err.text}</pre>}
      {(out.clipped || err.clipped) && (
        <p className={styles.hint}>… chỉ hiển thị {MAX_SHOWN_CHARS.toLocaleString('vi-VN')} ký tự đầu của mỗi luồng.</p>
      )}
      {!result.stdout && !result.stderr && <p className={styles.hint}>(Không có đầu ra)</p>}
      {onThu && ranOk && result.exitCode === 0 && coGiDeThu(state.lan?.ma ?? state.ma ?? '') && (
        <p className={styles.moiThu}>
          Chạy được với đầu vào này. Đầu vào khác thì sao?
          <button type="button" className={styles.choGoNut} onClick={onThu}>Thử cho hỏng</button>
        </p>
      )}
    </>
  );
}

function CutNotice({ result }: { result: RunResult }) {
  if (result.cutBy === 'user' || result.cutBy === 'timeout') {
    const boiNguoiHoc = result.cutBy === 'user';
    const giay = IDE_RUN_TIMEOUT_MS / 1000;
    return (
      <div className={`${styles.notice} ${styles.noticeWarn}`}>
        <strong>{boiNguoiHoc ? 'Bạn đã dừng chương trình' : `Đã dừng sau ${giay} giây`}</strong>
        <p>
          Chương trình chưa tự kết thúc — hay gặp nhất là một vòng lặp chưa chạm tới điều kiện
          dừng. Các biến của lần chạy này mất theo, nhưng{' '}
          <strong>mã trong trình soạn thảo vẫn còn nguyên</strong>: sửa điều kiện dừng rồi bấm
          Chạy lại.
        </p>
        {(result.stdout || result.stderr) && (
          <p>Phần đã in ra tới lúc dừng vẫn ở bên dưới (có thể thiếu một chút ở cuối).</p>
        )}
        {!boiNguoiHoc && (
          <p>Lần sau không cần chờ hết {giay} giây — nút “■ Dừng” cắt ngay lúc bạn bấm.</p>
        )}
      </div>
    );
  }

  if (result.timedOut) {
    return (
      <div className={`${styles.notice} ${styles.noticeWarn}`}>
        Hết giờ: chương trình chạy quá thời gian cho phép nên đã bị dừng.
      </div>
    );
  }

  return null;
}

function PlainEditor({
  code,
  onChange,
  onRun,
  onRetry,
}: {
  code: string;
  onChange: (next: string) => void;
  onRun: () => void | Promise<void>;
  onRetry: () => void;
}) {
  return (
    <div className={styles.fallback}>
      <div className={`${styles.notice} ${styles.noticeWarn}`} role="alert">
        <strong>Không tải được trình soạn thảo</strong>
        <p>
          Nhiều khả năng mạng ở đây chặn hoặc làm rớt tệp của trình soạn thảo. Ô gõ bên dưới
          vẫn chạy được: gõ mã rồi bấm “Chạy” như thường (chỉ không có tô màu cú pháp và gợi
          ý). Thụt dòng bằng 4 dấu cách.
        </p>
        <p>
          <button type="button" className={styles.retry} onClick={onRetry}>
            Thử lại
          </button>
        </p>
      </div>
      <textarea
        className={styles.fallbackInput}
        aria-label="Mã Python (trình soạn thảo dự phòng)"
        spellCheck={false}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        value={code}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            void onRun();
          }
        }}
      />
    </div>
  );
}
