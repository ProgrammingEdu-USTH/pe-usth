'use client';

// Python IDE: editor Monaco bên trái, kết quả bên phải. Bấm Run (hoặc Ctrl+Enter):
//  · tài khoản THẬT → POST /api/python/run, chạy trong sandbox Docker của máy chấm
//    trên Azure (src/arena/ide-run.service.ts, từ 02/12/2026);
//  · khách / chưa có phiên, máy chủ tắt/bận, hoặc mã dùng thư viện máy chủ không
//    có → Pyodide ngay trong trình duyệt, kèm một câu nói vì sao (src/lib/ide-may-chu.ts).
//
// Đây là công cụ, KHÔNG phải khóa học: không ghi tiến độ/XP/đăng ký.
//
// Lỗi HẠ TẦNG (máy chủ không có Docker, runner tắt, IDE chưa mở) được nói bằng
// một câu bình thường, nguyên văn thông điệp kỹ thuật thì gập vào <details>. Lỗi
// của MÃ người học (SyntaxError, exception, hết giờ) vẫn hiện nguyên như trước —
// đó mới là thứ công cụ này tồn tại để cho thấy.
//
// HAI THỨ CHỈ CÓ Ở ĐƯỜNG CLIENT (xem src/lib/ide-runner.ts):
//  · nút Chạy đổi thành "■ Dừng" trong lúc chạy, kèm đếm ngược 5 giây cuối —
//    trước bản này, gặp `while True:` là ngồi chờ hết 15 giây mà không có cách
//    nào dừng và cũng không biết bao giờ thì dừng;
//  · tự lưu mã đang soạn vào localStorage, để câu "mã của bạn vẫn còn nguyên"
//    còn đúng cả sau một lần F5.
// Đường MÁY CHỦ có giới hạn 10 s riêng trong container; "■ Dừng" ở đường đó huỷ
// request (backend thấy kết nối đóng thì giết container).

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

/**
 * Bản Monaco TỰ HOST, cùng origin với trang.
 *
 * VÌ SAO KHÔNG DÙNG CDN NỮA: mặc định `@monaco-editor/loader` nạp
 * `https://cdn.jsdelivr.net/npm/monaco-editor@0.55.1/min/vs` — tức mở /ide là
 * 12 lượt tải sang jsdelivr. Phòng máy chặn hoặc làm chậm domain đó là mất
 * trắng trang IDE, mà /ide đang là thứ duy nhất demo được (xem AGENTS.md: DB
 * dùng chung đang hỏng đăng nhập). Pyodide đã tự host ở
 * public/pyodide/v314.0.7/ đúng vì lý do này từ trước; Monaco bị bỏ sót.
 *
 * Thư mục GHIM PHIÊN BẢN (v0.57.0) nên nội dung không bao giờ đổi → có luật
 * cache `immutable` trong next.config.ts, giống /pyodide/:path*. Muốn nâng cấp
 * là chép sang thư mục mới rồi đổi hằng số này, KHÔNG ghi đè file cũ.
 *
 * Cách dựng lại thư mục (0.57.0 đã ghim trong package-lock.json vì
 * @monaco-editor/react khai nó là peer dependency):
 *     cp -r node_modules/monaco-editor/min/vs frontend/public/monaco/v0.57.0/vs
 * rồi bỏ ba nhóm KHÔNG bao giờ được tải với editor python (25 MB → 9,3 MB):
 *     rm -rf …/vs/nls/lang          # chỉ tải khi require.config đặt availableLanguages
 *     rm -rf …/vs/language/typescript && rm …/vs/assets/ts.worker-*.js
 *     find …/vs -name '*.d.ts' -delete
 * Thêm `language="typescript"`/`"json"` hay đổi ngôn ngữ giao diện ở đâu đó
 * thì phải chép lại ĐỦ, không thì editor treo đúng kiểu đang sửa.
 */
const MONACO_VS_PATH = '/monaco/v0.57.0/vs';

/**
 * Cờ "không nạp được Monaco" do chính `loader.init()` báo.
 *
 * Vì sao là biến ở TẦM MODULE chứ không phải state: factory của `dynamic()`
 * chạy một lần, ngoài React, trước khi component nào kịp mount. `useSyncExternalStore`
 * bên dưới đọc lại cờ này nên vẫn vào đúng vòng render.
 */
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

// Monaco chỉ chạy được trong trình duyệt (cần window/worker) nên tắt SSR.
//
// `loader.config()` phải gọi TRƯỚC khi <Editor> render lần đầu, vì chính
// <Editor> gọi `loader.init()` trong effect của nó và lúc đó cấu hình đã đóng.
// Đặt ngay trong factory của dynamic() là chỗ duy nhất bảo đảm thứ tự đó.
//
// Gọi thêm `loader.init()` ở đây KHÔNG phải để lấy monaco (đã có <Editor> lo)
// mà để bắt được lời TỪ CHỐI: `@monaco-editor/react` bắt lỗi rồi chỉ
// console.error, không đẩy gì ra giao diện — nên trước bản này 404/bị chặn
// trông y hệt "đang tải", mãi mãi. Hai lời gọi init() dùng chung một promise
// trong loader nên không tải hai lần.
const Editor = dynamic(
  async () => {
    const mod = await import('@monaco-editor/react');
    // Monaco chỉ gắn CSS của nó (391 KB) SAU khi tải và chạy xong phần JS, mà `onMount` không chờ CSS. Đo 23/12/2026
    // ở 1366×768, mạng 10 Mbps: khung mã hiện không kiểu chữ ~70 ms rồi nhảy 64px (CLS 0,23, ngưỡng tốt là 0,1);
    // mạng chậm hơn thì đứng hỏng lâu hơn. Xin trước để CSS về cùng lúc với JS.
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
  /** Thời gian chờ trong hàng đợi của máy chạy (ms). Backend/runner cũ không gửi → undefined. */
  queuedMs?: number;
  /**
   * Ai đã cắt lần chạy (chỉ đường client đặt — xem IdeRunResult trong
   * src/lib/ide-runner.ts). Kết quả từ máy chủ không có trường này, nên nhánh
   * máy chủ vẫn rơi vào đúng thông báo "Hết giờ" cũ.
   */
  cutBy?: 'timeout' | 'user';
  /** Chạy ở đâu: máy chủ (sandbox Docker trên Azure) hay trình duyệt (Pyodide). */
  chayO?: 'may-chu' | 'trinh-duyet';
  /** Định đi máy chủ mà phải chạy trong trình duyệt: câu nói vì sao. */
  ghiChu?: string;
  /** Đang đứng ở một `input()` chờ người học gõ (xem lib/ide-runner.ts). */
  choNhap?: boolean;
};

/** Một lần chạy có hỏi đáp: mã và các câu đã gõ. Mỗi câu trả lời là một lượt chạy lại từ đầu với cùng `hat`, nên phần đã in không đổi. */
type LanHoi = { ma: string; nhap: NhapIde };

type RunState =
  | { status: 'idle' }
  | {
      status: 'running';
      /**
       * Lần chạy NÀY có dừng được không. Chỉ đường client dừng được, nên cờ
       * này đi theo từng lần chạy chứ không phải đọc `ideRunnerMode()` lúc
       * render: đọc lúc render thì máy chủ (không thấy `?runner=`) và client
       * ra hai kết quả khác nhau, tức lệch hydration.
       */
      canStop: boolean;
      /** Mốc performance.now() lúc bấm Chạy, để đếm ngược mấy giây cuối. */
      startedAt: number;
      /** Đang chờ MÁY CHỦ: trần 15 s là của Pyodide, nên không đếm ngược (máy chủ có trần riêng). */
      mayChu?: boolean;
      /** Python còn đang tải: mã chưa chạy nên chưa có gì để đếm ngược. */
      dangTai?: boolean;
      /** Vừa trả lời một câu hỏi: giữ nguyên phần đã in trong lúc chạy tiếp, kẻo màn chớp trắng sau mỗi câu. */
      truoc?: RunResult;
    }
  | { status: 'done'; result: RunResult; lan?: LanHoi; /** Mã đã chạy ở máy chủ. */ ma?: string }
  | {
      status: 'error';
      kind: 'unavailable' | 'other';
      message: string;
      /** Nguyên văn thông điệp kỹ thuật, gập trong <details> cho người vận hành. */
      detail?: string;
    };

/** Chủ đề sáng/tối của trang: class `dark` trên <body> (xem SiteHeader/layout gốc). */
function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}
const getDark = () => document.body.classList.contains('dark');
const getDarkServer = () => false;

/**
 * "Đã qua lần render đầu ở client chưa".
 *
 * VÌ SAO CẦN: dải "đã khôi phục bản tự lưu" là chữ THẬT trong DOM, mà máy chủ
 * không đọc được localStorage nên HTML nó trả về không bao giờ có dải đó. Vẽ
 * dải ngay lần render đầu ở client là lệch hydration.
 *
 * Vì sao `useSyncExternalStore` chứ không `setState` trong effect: đây đúng là
 * cơ chế React dành cho giá trị CHỈ CÓ Ở CLIENT — `getServerSnapshot` trả
 * false, React tự so lại sau khi hydrate rồi render thêm một lượt. Viết bằng
 * `useEffect(() => setX(true))` thì lint `react-hooks/set-state-in-effect`
 * chặn, và nó chặn đúng: đó là một lượt render phụ đi qua state không cần thiết.
 */
function subscribeHydrated() {
  // Không bao giờ đổi sau khi hydrate xong, nên không cần đăng ký gì.
  return () => {};
}
const getHydrated = () => true;
const getHydratedServer = () => false;

/**
 * Máy này gõ bằng ngón tay (điện thoại, máy tính bảng) hay bằng bàn phím và chuột?
 *
 * Monaco ghi rõ là không hỗ trợ trình duyệt di động, và nó nặng khoảng 1,2 MB: trên điện thoại mạng chậm phải chờ
 * 14,6 s mới gõ được (đo 28/11/2026). Con trỏ chính là ngón tay thì dùng `CodeField`, một ô gõ thường, có ngay.
 */
const TOUCH = '(pointer: coarse)';
function subscribeTouch(onChange: () => void) {
  const query = window.matchMedia(TOUCH);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}
const getTouch = () => window.matchMedia(TOUCH).matches;
const getTouchServer = () => false;

/**
 * Trần số ký tự DỰNG vào DOM cho mỗi luồng. Backend cho phép tới 1 MB (~500 nghìn
 * dòng với `print('x')`); dựng hết vào <pre> làm trình duyệt khựng hàng giây.
 * Chỉ cắt phần HIỂN THỊ, dữ liệu trả về vẫn nguyên.
 */
const MAX_SHOWN_CHARS = 200_000;

function clip(text: string): { text: string; clipped: boolean } {
  return text.length > MAX_SHOWN_CHARS
    ? { text: text.slice(0, MAX_SHOWN_CHARS), clipped: true }
    : { text, clipped: false };
}

// Chỉ còn hai loại lỗi từ khi bỏ đường máy chủ: `unavailable` (không dựng được
// Pyodide/Worker) và `other`. Hai loại cũ — `private` (401, backend đòi JWT) và
// `busy` (429, hàng đợi máy chủ) — không còn nguồn nào sinh ra.
const ERROR_TITLES: Record<Extract<RunState, { status: 'error' }>['kind'], string> = {
  unavailable: 'Chưa chạy được Python trong trình duyệt',
  other: 'Lỗi',
};

/**
 * Mã /ide mở ra, và nó đến từ đâu. BA nguồn, thứ tự ưu tiên nằm trong
 * `pickIdeOpeningCode` (src/lib/ide-runner.ts, có test):
 *  1. `/ide#code=…` — bàn giao từ nút "Thử ngay trong IDE" của trang bài học
 *     (xem src/lib/ide-handoff.ts). Tham số méo hoặc quá dài → coi như không có.
 *  2. bản tự lưu trong localStorage;
 *  3. ví dụ mặc định — không bao giờ để trang trắng.
 *
 * Đọc ngay lúc khởi tạo state (không phải trong effect) để editor mở ra đã có
 * đúng mã, khỏi nhấp một nhịp ví dụ mặc định. Không gây lệch hydration: máy chủ
 * không thấy fragment lẫn localStorage nên nó trả DEFAULT_CODE, nhưng `code`
 * chỉ chảy vào Monaco — thứ tải động với ssr:false — nên HTML của máy chủ và
 * lần render đầu ở client đều là khung "Đang tải trình soạn thảo…", không có
 * chữ nào khác nhau. Dải "đã khôi phục" thì KHÁC: nó là chữ thật trong HTML,
 * nên nó bật lên trong effect, sau hydration (xem `restored` bên dưới).
 */
function initialOpening(): { code: string; source: IdeCodeSource; la: boolean; maCu: string[] } {
  if (typeof window === 'undefined') return { code: DEFAULT_CODE, source: 'default', la: false, maCu: [] };
  const luu = loadIdeCode();
  const daLuu = luu === null ? null : docDauLa(luu);
  const mo = pickIdeOpeningCode({
    hashCode: readIdeCodeFromHash(window.location.hash),
    savedCode: daLuu?.ma,
    defaultCode: DEFAULT_CODE,
  });
  // Bản đã tin rồi sửa tiếp nằm ở cả địa chỉ lẫn bản tự lưu. Tải lại thì hai bản trùng chữ, và bản tự lưu nói là đã tin: hỏi
  // lại chỉ làm phiền, mà hai bản cùng chữ khác dấu còn đẩy nhau chiếm chỗ trong các đoạn đã cất.
  const daTin = daLuu !== null && !daLuu.la && daLuu.ma === mo.code;
  const la = mo.source === 'hash'
    ? !daTin && (needsLinkConfirm(mo.source) || coDauLa(window.location.hash))
    : mo.source === 'autosave' && daLuu!.la;
  // Link thắng bản tự lưu, nhưng bản nháp đang có phải lấy lại được chứ không lặng lẽ biến mất.
  const cu = loadIdeMaCu();
  const them = mo.source === 'hash' && laMaCuaToi(daLuu?.ma) ? catMa(cu, luu!) : cu;
  return { ...mo, la, maCu: them.filter((m) => m !== ghiDauLa(mo.code, la)) };
}

/** Cất mã đang mở vào `#code=`, cùng cơ chế nút "Thử ngay trong IDE" (src/lib/ide-handoff.ts). */
function ghiVaoDiaChi(ma: string, la: boolean) {
  const href = ideCodeHref(ma);
  if (href) window.history.replaceState(null, '', la ? themDauLa(href) : href);
}

/** Mã người học tự viết: khác ví dụ mặc định và mọi ví dụ có sẵn. Chỉ thứ này mới đáng giữ hộ khi bị thay. */
const laMaCuaToi = (ma: string | null | undefined): ma is string =>
  Boolean(ma?.trim()) && ma !== DEFAULT_CODE && !IDE_EXAMPLES.some((v) => v.code === ma);

export default function IdeClient({ bai }: { bai: BaiDuAn }) {
  const [opening] = useState(initialOpening);
  const [code, setCode] = useState(opening.code);
  const [state, setState] = useState<RunState>({ status: 'idle' });
  const dark = useSyncExternalStore(subscribeTheme, getDark, getDarkServer);
  // Giao diện "Đài thiên văn": Monaco không đọc CSS, nên nền ô mã phải được theme
  // RIÊNG (xem lib/monaco-thien-van.ts). Máy chủ luôn là lofi; client đọc thuộc tính
  // trên <html> sau hydrate.
  const thienVan = useSyncExternalStore(dangKyGiaoDien, () => docGiaoDien() === 'thien-van', () => false);
  // Nội dung editor MỚI NHẤT, cập nhật đồng bộ trong onChange. Ctrl+Enter được gắn
  // MỘT lần lúc Monaco mount; nếu run() đọc state `code` (chỉ mới sau render kế)
  // thì gõ xong bấm phím tắt ngay có thể chạy bản cũ vài ký tự — đã đo được.
  const codeRef = useRef(code);
  const updateCode = useCallback((chu: string) => {
    // Dài ra một lúc hơn 8 ký tự là vừa dán; gõ tay thì để nguyên từng phím.
    const next = chu.length > codeRef.current.length + 8 ? sachMa(chu) : chu;
    codeRef.current = next;
    setCode(next);
  }, []);

  const layMa = useCallback(() => codeRef.current, []);
  const thuHong = useThuHong(layMa);
  const { quen: quenThu, dong: dongThu, thu: thuCho } = thuHong;
  const dangThu = thuHong.trang.status === 'dang';
  /** Mở "Xem từng bước" với một đầu vào khác (xem CodeVisualizer). */
  const moBuocRef = useRef<((ma: string, dauVao: string) => void) | null>(null);

  const running = state.status === 'running';
  // Lần chạy đang treo có dừng được không, và nó bắt đầu lúc nào. Rút ra thành
  // hai giá trị vô hướng để làm dep của effect đếm ngược: để nguyên object
  // `state` thì effect dựng lại interval sau MỌI lần setState.
  const canStop = state.status === 'running' && state.canStop;
  const runStartedAt = state.status === 'running' ? state.startedAt : 0;
  // Số giây đếm ngược đang hiện. Khai ở đây — trước `run()` — vì `run()` phải
  // xoá số sót của lần chạy trước; mọi lời giải thích nằm ở chỗ bắc bộ hẹn, tìm
  // "Đếm ngược mấy giây cuối" bên dưới.
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  /**
   * Lúc bấm Chạy hoặc "Lấy lại" gần nhất. Cả hai cú bấm đều đưa một nút KHÁC tới đúng chỗ ngón tay (Dừng, "cho chạy"), nên
   * cú thứ hai của một lần bấm đúp phải bị bỏ qua.
   */
  const bamLucRef = useRef(-Infinity);
  const laBamDup = useCallback(() => performance.now() - bamLucRef.current < 500, []);
  /** Request đang chờ máy chủ (tài khoản thật) — "■ Dừng" huỷ nó. */
  const mayChuRef = useRef<AbortController | null>(null);
  // Ô kết quả, và cờ "lần chạy này do người học bấm, kết quả về thì kéo ô vào
  // màn". Trên điện thoại ô nằm DƯỚI editor 55vh: đo ở 390×844 có băng khôi
  // phục, nó bắt đầu ở y = 888 — bấm Chạy xong màn hình không đổi một pixel.
  // Luật quyết định nằm ở lib/ide-output-scroll.ts.
  const outputRef = useRef<HTMLElement | null>(null);
  const keoKetQuaRef = useRef(false);
  // Cho CodeVisualizer tô dòng đang chạy ngay trong Monaco. Giữ ở đây vì chỉ
  // `onMount` của editor mới có hai đối tượng này; mọi việc với decoration nằm
  // trong CodeVisualizer.
  const monacoRef = useRef<MonacoHandle | null>(null);
  // Chỗ đặt nút "Xem từng bước" trên thanh công cụ, cạnh nút Chạy — người dùng
  // bảo để dưới cuối trang thì không ai thấy. Dùng state chứ không dùng ref vì
  // CodeVisualizer phải render LẠI khi chỗ này có thật (ref thay đổi không báo
  // cho React biết); nó portal nút vào đây, nên trạng thái nút vẫn do chính nó
  // giữ, không phải một bản sao ở đây.
  const [visualizeSlot, setVisualizeSlot] = useState<HTMLSpanElement | null>(null);

  // --- TỰ LƯU MÃ ĐANG SOẠN -------------------------------------------------
  // Luật chọn nguồn và ba hàm đọc/ghi/xoá nằm ở src/lib/ide-runner.ts (có test);
  // ở đây chỉ còn phần nối vào React.

  /**
   * Có đang hiện dải "đã khôi phục bản tự lưu" không.
   *
   * VÌ SAO PHẢI HIỆN CHO BIẾT thay vì khôi phục im lặng: người học mở /ide ra
   * thấy một đoạn mã mình không vừa gõ thì phản ứng đầu tiên là "trang hỏng"
   * hoặc "mất bài", chứ không phải "à, nó nhớ hộ mình".
   *
   * Dẫn xuất ra chứ không giữ thành state riêng: nguồn mã (`opening.source`)
   * đã chốt lúc mở trang và không đổi nữa, nên chỉ còn hai biến thật — đã
   * hydrate chưa, và người dùng đã đóng dải chưa.
   */
  const hydrated = useSyncExternalStore(subscribeHydrated, getHydrated, getHydratedServer);
  const [restoreDismissed, setRestoreDismissed] = useState(false);

  /**
   * Mã đến từ một ĐƯỜNG LINK (`/ide#code=…`) và sắp chạy trong trình duyệt của
   * chính người mở — hỏi một câu trước khi chạy.
   *
   * Đo được trên bản thật: trong Worker thì `localStorage`/`document` đều không
   * với tới (cách ly miễn phí), NHƯNG `fetch` mở và một lời gọi
   * `POST /auth/refresh` kèm `credentials:'include'` trả về access token của
   * chính người đang xem. Nên thiệt hại không phải đọc trộm token mà là CHIẾM
   * PHIÊN, và chặn `ctypes` không giải quyết gì vì `js.fetch` là API hợp pháp.
   *
   * Đây KHÔNG phải lớp phòng thật — lớp thật là tách origin. Nó chỉ cắt chuỗi
   * "gửi link, người kia bấm Chạy, xong" bằng một lần hỏi, và chỉ hỏi đúng ca
   * đáng hỏi. Mã người học tự gõ hoặc khôi phục từ máy họ thì không hỏi.
   *
   * Câu hỏi đi theo ĐOẠN MÃ đang nằm trong ô, không theo trang: thay bằng ví dụ có sẵn thì hết hỏi, lấy đoạn của link về
   * thì hỏi lại. Chỉ `tinVaChay` mới đổi một đoạn mã từ "lạ" sang "đã tin".
   */
  const [maLa, setMaLa] = useState(opening.la);
  const askLink = hydrated && maLa;
  const restored = hydrated && !maLa && opening.source === 'autosave' && !restoreDismissed;
  // `run` là useCallback rỗng deps (xem codeRef ở trên, cùng lý do): đọc state
  // trong đó là đọc bản của lần render đầu, tức cú bấm NGAY sau khi xác nhận sẽ
  // vẫn thấy "chưa xác nhận". Gương ra ref để nó luôn đọc giá trị mới nhất.
  const maLaRef = useRef(maLa);
  const datMaLa = useCallback((la: boolean) => {
    maLaRef.current = la;
    setMaLa(la);
  }, []);

  /** Các đoạn mã bị ví dụ hoặc link thay chỗ (lib/ma-cu.ts). Ô chọn ví dụ nằm sát nút Chạy: chạm nhầm là mất cả bài. */
  const [maCu, setMaCu] = useState(opening.maCu);
  const maCuRef = useRef(maCu);
  const datMaCu = useCallback((ds: string[]) => {
    maCuRef.current = ds;
    setMaCu(ds);
    saveIdeMaCu(ds);
  }, []);
  // Mở từ link: bản nháp cũ còn trong kho tự lưu tới lần sửa đầu tiên thôi, nên phải cất ngay sang chỗ riêng.
  useEffect(() => {
    if (opening.source === 'hash' && opening.maCu.length) saveIdeMaCu(opening.maCu);
  }, [opening]);

  const tuLinkRef = useRef(opening.source === 'hash');
  /** Đã ghi bản sửa của mã trong link chưa. Rồi thì hoàn tác về đúng mã gốc cũng phải ghi, kẻo tải lại ra bản đã bỏ. */
  const daGhiLinkRef = useRef(false);
  /**
   * Mã đang mở, nếu đáng cất. Mã từ link chưa được tin CŨNG cất, kèm dấu, vì người học có thể đã viết tiếp vào đó: không
   * cất là mất bài (soát 22/12/2026), cất mà không dấu là lấy về chạy được không ai hỏi.
   */
  const maDangGiu = useCallback(
    () => (laMaCuaToi(codeRef.current) ? ghiDauLa(codeRef.current, maLaRef.current) : null),
    [],
  );
  /** Thay cả đoạn mã và thôi theo link: gỡ `#code` để lần tải lại đọc bản tự lưu. */
  const thayMa = useCallback((moi: string, ds: string[]) => {
    const { ma, la } = docDauLa(moi);
    datMaCu(ds.filter((m) => m !== moi));
    if (tuLinkRef.current) {
      tuLinkRef.current = false;
      window.history.replaceState(null, '', window.location.pathname);
    }
    // Một trong hai bên là mã lạ thì xoá luôn lịch sử hoàn tác. Để lại thì Ctrl+Z, Ctrl+Y đưa mã của link (kể cả link khác)
    // về mà không hỏi, hoặc hỏi nhầm về chính mã của người học.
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
  /** Mã đang vướng ở một bài học, vừa đem sang đây. Mã đang có trong ô soạn được cất như khi mở ví dụ. */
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
  /** ✕: bỏ các đoạn đang hiện ở đây, chừa lại phần một thẻ khác vừa cất mà người học chưa thấy. */
  const boMaCu = useCallback(() => {
    const cuaTheKhac = loadIdeMaCu().filter((m) => !maCuRef.current.includes(m));
    datMaCu([]);
    saveIdeMaCu(cuaTheKhac);
  }, [datMaCu]);

  // Ghi có HOÃN: `setItem` là lời gọi đồng bộ trên main thread, ghi mỗi phím
  // nghĩa là tuần tự hoá lại cả bài sau từng ký tự. Mỗi lần `code` đổi, hẹn
  // lại từ đầu — nên một câu gõ liền mạch chỉ tốn đúng một lượt ghi.
  //
  // Mở từ link thì phần sửa đi vào CẢ địa chỉ: `#code=` thắng bản tự lưu, nên trước đây tải lại trang (điện thoại hết bộ
  // nhớ cũng tự tải lại) là về đúng đoạn trong link và bản sửa mất. Chưa sửa gì thì chưa ghi, để không đè bản nháp cũ.
  const luu = useCallback((ma: string) => {
    if (tuLinkRef.current) {
      if (ma === opening.code && !daGhiLinkRef.current) return;
      daGhiLinkRef.current = true;
      // Component bị gỡ sau khi địa chỉ đã là trang khác: đừng viết đè địa chỉ của trang đó.
      if (window.location.pathname === '/ide') ghiVaoDiaChi(ma, maLaRef.current);
    }
    saveIdeCode(ghiDauLa(ma, maLaRef.current));
  }, [opening]);
  useEffect(() => {
    const hen = setTimeout(() => luu(code), IDE_AUTOSAVE_DEBOUNCE_MS);
    return () => clearTimeout(hen);
  }, [code, luu]);

  // Chốt sổ khi rời trang. Thiếu bước này thì đúng mấy ký tự cuối — thứ người
  // ta vừa gõ xong rồi F5 — là thứ bị mất, tức là mất đúng cái mà tự lưu tồn
  // tại để giữ.
  //
  // `pagehide` chứ không `beforeunload`: beforeunload làm trình duyệt bỏ trang
  // ra khỏi bộ nhớ đệm back/forward, và Safari trên iOS gần như không bắn nó
  // khi người dùng chuyển app. `pagehide` bắn cả khi trang chỉ bị ĐÓNG BĂNG.
  useEffect(() => {
    const luuNgay = () => luu(codeRef.current);
    window.addEventListener('pagehide', luuNgay);
    return () => {
      window.removeEventListener('pagehide', luuNgay);
      // Cả lúc component bị gỡ: điều hướng trong app (next/link) không bắn
      // pagehide lần nào.
      luuNgay();
    };
  }, [luu]);

  /** "Dùng ví dụ mặc định": bỏ bản tự lưu và quay về ví dụ gốc. */
  const dungViDuMacDinh = useCallback(() => {
    moViDu(DEFAULT_CODE);
    clearIdeCode();
    setRestoreDismissed(true);
    // Effect ghi-có-hoãn ở trên sẽ lưu lại chính DEFAULT_CODE sau 800 ms. Vô
    // hại: `pickIdeOpeningCode` so bản lưu với ví dụ mặc định và coi trùng là
    // 'default', nên lần mở sau không báo "đã khôi phục" nữa.
  }, [moViDu]);

  // --- LƯỚI AN TOÀN KHI KHÔNG NẠP ĐƯỢC TRÌNH SOẠN THẢO ---------------------
  // Ba tín hiệu đi vào editorLoadPhase() (src/lib/editor-load-gate.ts, có test):
  // mount được chưa, loader đã từ chối chưa, và đã chờ bao lâu.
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
    // Mốc đặt trong effect (chạy ở client) chứ không phải lúc khởi tạo module:
    // trang có thể nằm sẵn trong bộ nhớ đệm back/forward hàng phút trước khi
    // người dùng mở lại, mốc cũ sẽ ra "đã chờ 3 phút" ngay lần render đầu.
    // performance.now() chứ không Date.now(): đây là đồng hồ ĐƠN ĐIỆU, không bị
    // kéo lùi khi máy đồng bộ NTP hay người dùng chỉnh giờ. Người chấm độc lập
    // bắt được chỗ này: với Date.now(), một lần chỉnh lùi trong 12 giây chờ sẽ
    // làm hiệu số nhỏ hơn trần, cổng trả 'loading', và vì bộ đếm chỉ bắn MỘT
    // lần nên trang đứng mãi ở "Đang tải" — đúng cái lỗi bản sửa này đang chữa.
    editorStartedAtRef.current = performance.now();
    // Hẹn LẠI chứ không hẹn một lần: nếu lượt bắn đầu vì lý do nào đó chưa đủ
    // trần (đồng hồ, tab bị treo rồi tỉnh), lượt sau vẫn kiểm tiếp. Dừng hẳn
    // khi đã quá trần, nên không phải vòng lặp vô hạn.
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

  /**
   * "Thử lại" = TẢI LẠI TRANG, không phải dựng lại <Editor>.
   *
   * Vì sao: `@monaco-editor/loader` giữ một promise duy nhất cho cả vòng đời
   * trang (`isInitialized` + `wrapperPromise` trong monaco-loader.js). Một khi
   * promise đó đã từ chối thì mọi lần `loader.init()` sau đều nhận lại đúng
   * lời từ chối cũ — dựng lại component chỉ cho ra khung "đang tải" treo lần
   * nữa. Chỉ lần tải trang mới mới có loader mới.
   *
   * Mã người dùng đang gõ được cất vào fragment trước khi tải lại (cùng cơ chế
   * nút "Thử ngay trong IDE" của trang bài học, xem src/lib/ide-handoff.ts) nên
   * thử lại KHÔNG mất bài. `replaceState` đổi địa chỉ mà không điều hướng, rồi
   * `reload()` nạp lại chính địa chỉ đó — đặt thẳng `location.hash` bằng giá
   * trị đang có thì trình duyệt coi là không đổi và không tải lại gì.
   */
  const retryEditor = useCallback(() => {
    ghiVaoDiaChi(codeRef.current, maLaRef.current);
    window.location.reload();
  }, []);

  const run = useCallback(async (tiep?: LanHoi & { truoc: RunResult }) => {
    if (abortRef.current) return; // đang chạy: bỏ qua cú bấm thứ hai
    if (maLaRef.current) return; // mã từ link chưa được xác nhận — xem `askLink`
    // Chốt đoạn mã ngay lúc bấm. Đọc lại `codeRef` sau khi chờ máy chủ thì chạy phải đoạn vừa thay vào, kể cả đoạn từ link
    // mà cổng ở trên chưa hề xét (soát 22/12/2026).
    const ma = tiep?.ma ?? codeRef.current;
    const nhap = tiep?.nhap ?? { dong: [], hat: Math.floor(Math.random() * 2 ** 31), het: false };
    dongThu();
    if (!tiep) touchFieldRef.current?.blur(); // hạ bàn phím ảo xuống, nếu không nó che đúng ô kết quả
    const controller = new AbortController();
    abortRef.current = controller;
    bamLucRef.current = performance.now();
    if (!tiep) keoKetQuaRef.current = true; // đang trả lời dở thì ô gõ tự lo chỗ đứng của nó (xem ChoGo)
    // Pyodide ngay trong trình duyệt — đường DUY NHẤT từ 25/10/2026. Nhánh gửi
    // lên `POST /api/python/run` đã đi cùng `src/python-runner/`.
    setSecondsLeft(null); // xem chú thích của bộ đếm ngược: xoá số sót của lần trước
    // `canStop: true` không còn điều kiện: chỉ đường client mới cắt được lần
    // chạy (bằng `terminate()`), và nay chỉ còn đường đó.
    // Máy chủ chạy một mạch rồi trả kết quả, không dừng lại hỏi được, nên mã có input() luôn chạy ở đây.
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
      // Trần 15 s của Pyodide chỉ tính từ lúc worker báo đã chạy mã.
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

  /** Trả lời câu `input()` đang chờ. Để nguyên tay trong ô: chương trình thường hỏi tiếp ngay. */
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

  /** Đưa con trỏ tới đúng dòng máy vừa nói, để người học sửa ngay mà không phải đếm dòng. */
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

  /**
   * Kết quả vừa về (xong, bị cắt, hay lỗi) mà ô kết quả nằm ngoài màn ⇒ kéo nó
   * vào. Chờ tới lúc KẾT QUẢ VỀ chứ không cuộn ngay lúc bấm: trong lúc chạy,
   * nút "■ Dừng" ở trên editor phải còn trong tầm tay — cuộn sớm là đẩy nó ra
   * khỏi màn đúng lúc người học có thể cần nó.
   *
   * Effect (sau khi React đã vẽ ô kết quả mới) chứ không gọi ngay sau
   * setState: lúc đó DOM còn là bản cũ. `block: 'nearest'` cuộn ÍT NHẤT có thể;
   * máy tính xếp ngang thì `canKeoKetQua` trả false và không có gì xảy ra.
   */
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

  /**
   * Người học bấm "■ Dừng".
   *
   * KHÔNG abort `abortRef`: lần chạy bị dừng vẫn phải được VẼ RA (thông báo
   * "bạn đã dừng chương trình" + nhắc rằng mã trong editor còn nguyên), mà
   * nhánh client bỏ qua kết quả khi `controller.signal.aborted`. Abort ở đây
   * là tự bịt miệng chính thông báo mình vừa viết.
   *
   * Việc cắt thật — `terminate()` worker rồi nạp sẵn worker thay thế — nằm
   * trong `stopInBrowser()` (src/lib/ide-runner.ts); promise của `runInBrowser`
   * resolve với `cutBy: 'user'` và `run()` ở trên hiển thị nó như một lần chạy
   * bình thường bị cắt, không phải một lỗi.
   */
  const stop = useCallback(() => {
    // Chạy đổi thành Dừng ngay dưới ngón tay: cú thứ hai của một lần chạm đúp từng dừng luôn chương trình rồi báo
    // nhầm là "vòng lặp chưa chạm tới điều kiện dừng" (đo 22/12/2026: dừng sau 0,19 s, mã chỉ có một dòng print).
    if (laBamDup()) return;
    // Đang chờ máy chủ: huỷ request — backend thấy kết nối đóng thì giết container.
    if (mayChuRef.current) mayChuRef.current.abort();
    else stopInBrowser();
  }, [laBamDup]);

  /**
   * "Tôi tin đoạn mã này — cho chạy": tin VÀ chạy, một cú bấm.
   *
   * Trước đây nút này chỉ bỏ dải cảnh báo và KHÔNG có gì chạy, dù nhãn hứa
   * "cho chạy". Người dùng phải bấm Chạy lần nữa.
   *
   * Bản tự lưu đang mang dấu "mã lạ" thì ghi lại ngay: `luu` chỉ chạy khi mã ĐỔI, nên không ghi là lần mở sau hỏi lại.
   */
  const tinVaChay = useCallback(() => {
    if (laBamDup()) return;
    datMaLa(false);
    if (loadIdeCode() === ghiDauLa(codeRef.current, true)) saveIdeCode(codeRef.current);
    void run();
  }, [datMaLa, laBamDup, run]);

  /**
   * Đếm ngược mấy giây cuối. Mốc lấy bằng `performance.now()` — đồng hồ ĐƠN
   * ĐIỆU, không bị kéo lùi khi máy đồng bộ NTP; cùng lý do như bộ đếm chờ
   * Monaco ở trên.
   *
   * Nhịp 250 ms chứ không 1000 ms: với nhịp 1 giây, con số hiện ra có thể đã
   * cũ gần một giây, nên người đọc thấy "còn 1 s" rồi bị cắt ngay — đúng cái
   * bất ngờ mà đếm ngược sinh ra để dẹp.
   *
   * ĐỒNG HỒ ĐƯỢC ĐỌC TRONG BỘ HẸN, không phải lúc render. `performance.now()`
   * là hàm không thuần khiết: gọi nó giữa lúc render làm cùng một cây React
   * cho ra hai kết quả khác nhau, và lint `react-hooks/purity` chặn đúng chỗ
   * đó. Nhưng `setSecondsLeft` cũng không được gọi THẲNG trong thân effect
   * (`react-hooks/set-state-in-effect`) — nên cả hai luật cùng dẫn về một
   * khuôn: effect chỉ bắc bộ hẹn, mọi lượt đặt state đi qua bộ hẹn đó.
   *
   * Giá trị cũ của lần chạy TRƯỚC bị che bằng `canStop` lúc render, và `run()`
   * đặt lại null ngay khi bấm Chạy — thiếu bước đó thì 250 ms đầu của lần chạy
   * mới còn hiện "tự dừng sau 0 s" sót lại từ lần vừa bị cắt. Chính vì `run()`
   * dùng tới nó mà `secondsLeft` được khai ở TRÊN `run()`, không phải ở đây.
   */
  useEffect(() => {
    if (!canStop) return;
    const dem = () => setSecondsLeft(countdownSeconds(performance.now() - runStartedAt));
    const nhip = setInterval(dem, 250);
    return () => clearInterval(nhip);
  }, [canStop, runStartedAt]);
  const demNguoc = canStop && !(state.status === 'running' && (state.mayChu || state.dangTai)) ? secondsLeft : null;

  // Rời trang giữa chừng thì huỷ request đang treo (container vẫn tự hết giờ ở máy chủ).
  useEffect(() => () => abortRef.current?.abort(), []);

  // Nạp sẵn runtime lúc người học còn đang gõ, nhưng SAU trình soạn thảo. Runtime ~6,3 MB trên dây; nạp
  // cùng lúc thì trên mạng 1,6 Mbps nó giành hết băng thông, Monaco quá trần chờ và trang báo "không tải được
  // trình soạn thảo" dù chẳng có gì bị chặn (đo 26/11/2026: hỏng 3/3 lượt; hoãn lại thì editor lên sau
  // ~10,3 s, 3/3). Bấm Chạy trước lúc đó vẫn được: lượt chạy tự dựng runtime.
  const editorSettled = editorPhase !== 'loading';
  useEffect(() => {
    if (editorSettled) warmIdeRunner();
  }, [editorSettled]);
  useEffect(() => disposeIdeRunner, []);

  return (
    <>
      <PageStyles hrefs={['/static/css/edu-theme.css']} />
      {/* data-tv-surface: /ide nhận giao diện "Đài thiên văn" ở mức token (H2). */}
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
              {/* Đếm ngược để ĐỂ CẠNH nút Dừng, không nhét vào khung kết quả:
                  khung đó có aria-live="polite" nên một con số đổi mỗi 250 ms
                  sẽ bị đọc đi đọc lại cho người dùng trình đọc màn hình. Câu
                  nói ra luật ("không tự dừng sau 15 giây sẽ bị cắt") nằm trong
                  khung kết quả và chỉ đọc một lần — xem <Output>. */}
              {demNguoc !== null && (
                <span className={styles.countdown} aria-hidden="true">
                  tự dừng sau {demNguoc} s
                </span>
              )}
              {/* MỘT nút đổi vai, không phải hai nút cạnh nhau (mẫu của
                  PyScript: editor đang chạy thì Run thành Stop). Chi phí bằng
                  không, mà đổi được cảm giác "hệ thống cắt tôi" thành "tôi dừng
                  nó". Đường máy chủ không dừng được nên vẫn vô hiệu hoá như cũ. */}
              {/* Vô hiệu hoá khi mã từ link chưa được xác nhận. Trước đây nút
                  vẫn bấm được nhưng `run()` lặng lẽ `return` ở cổng xác nhận —
                  người dùng bấm Chạy và KHÔNG có gì xảy ra, không một lời giải
                  thích. Nút mờ cạnh dải cảnh báo thì tự nói ra lý do. */}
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
            // Mã này đến từ một đường link và sắp chạy trong trình duyệt của
            // chính người đang mở. Nói thẳng điều đó rồi để họ quyết — xem
            // `needsLinkConfirm` trong ide-runner.ts để biết vì sao chỉ hỏi ở
            // đúng ca này.
            <div className={styles.restored} role="status">
              <span>
                Đoạn mã này đến từ một đường link, và nó sẽ chạy ngay trong trình duyệt của
                bạn. Chỉ chạy nếu bạn tin nơi gửi link.
              </span>
              <button
                type="button"
                className={styles.restoredAction}
                onClick={tinVaChay}
                disabled={running} // lần chạy trước chưa xong thì "cho chạy" không chạy được gì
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
              {/* Tên tệp là chỉ dẫn cho MẮT. Vùng này đã mang `aria-label` nói đúng
                  điều đó, nên dải ẩn với trình đọc màn hình thay vì bắt nó đọc một
                  nhãn thứ hai cho cùng một khung. */}
              <div className={styles.paneHead} aria-hidden="true">main.py</div>
              <div className={styles.editorBody}>
              {/* Monaco ~1,2 MB: trên điện thoại mạng chậm dựng xong sau ~14,6 s (đo 28/11/2026). Trong lúc đó hiện
                  luôn đoạn mã (chỉ đọc, đã có trong HTML máy chủ) để đọc và bấm Chạy được ngay; Monaco lên thì gỡ. */}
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
              ) : hydrated && ( // chờ hydrate mới biết máy có cảm ứng không; dựng sớm là điện thoại tải thừa Monaco
                <Editor
                  height="100%"
                  language="python"
                  theme={thienVan ? (dark ? MONACO_THIEN_VAN_DEM : MONACO_THIEN_VAN_NGAY) : dark ? 'vs-dark' : 'light'}
                  beforeMount={dinhNghiaThemeThienVan}
                  value={code}
                  onChange={(v) => updateCode(v ?? '')}
                  onMount={(editor, monaco) => {
                    // addCommand đè lệnh mặc định của Ctrl+Enter trong Monaco (chèn dòng mới).
                    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => void run());
                    monacoRef.current = { editor, monaco };
                    setEditorMounted(true);
                  }}
                  options={{
                    minimap: { enabled: false },
                    // 14 -> 15 và lineHeight 24: ba trên bốn người trả lời khảo sát
                    // 29/10 chọn "nhiều chỗ chữ quá nhỏ", và repo đã nâng ba ô gõ của
                    // bài học lên 16px vì cùng lý do. KHÔNG lấy kèm hai tuỳ chọn còn
                    // lại của nhánh `test` (`renderLineHighlight: none`,
                    // `overviewRulerLanes: 0`): chúng GỠ hai chỉ dẫn định hướng —
                    // dòng đang đứng và vạch đánh dấu trên thanh cuộn — chứ không
                    // thêm gì, và không có bằng chứng nào nói người học muốn mất chúng.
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
              {/* `aria-hidden` cùng lý do như dải bên trái: section đã tên là "Kết
                  quả", nên một dải chữ y hệt chỉ làm trình đọc màn hình nói hai lần. */}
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
                    {/* Chỉ khi khung còn trống: đã chạy mã thì chỗ này là của kết quả. */}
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

          {/* Xem từng bước: chạy MỘT lượt trong cùng sandbox rồi bước qua vết
              cục bộ. Toàn bộ nằm trong component — xem
              frontend/src/components/code-visualizer/CodeVisualizer.tsx. */}
          <CodeVisualizer codeRef={codeRef} editorRef={monacoRef} triggerHost={visualizeSlot} showSource={touch} locked={askLink || dangThu} moRef={moBuocRef} />
        </main>
      </div>
    </>
  );
}

/**
 * Ô gõ cho `input()`, đứng ngay sau câu hỏi như trong một cửa sổ dòng lệnh thật.
 *
 * Trước 23/12/2026 input() ở /ide luôn báo EOFError, trong khi "Tên bạn là gì?" là chương trình thứ hai của mọi người mới học.
 */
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
  /** Mời thử với đầu vào khác; bỏ trống khi mã đến từ link chưa được xác nhận. */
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
        {/* Nói LUẬT một lần ở đây (chứ không để đếm ngược nói hộ): khung này
            có aria-live="polite" nên câu này được đọc đúng một lượt, và người
            học biết trước cả hai điều — có hạn 15 giây, và có nút dừng ngay. */}
        {state.canStop
          && ` Chương trình không tự kết thúc trong ${IDE_RUN_TIMEOUT_MS / 1000} giây sẽ bị cắt;`
            + ' bấm “■ Dừng” để cắt ngay.'}
      </p>
    );

  if (state.status === 'error') {
    // Hạ tầng chưa sẵn sàng thì KHÔNG tô đỏ: người học không làm gì sai cả.
    const infra = state.kind === 'unavailable';
    return (
      <div className={`${styles.notice} ${infra ? styles.noticeWarn : styles.noticeError}`} role="alert">
        <strong>
          {ERROR_TITLES[state.kind]}
        </strong>
        <p>{state.message}</p>
        {/* Gập chứ không xoá: giảng viên/trợ giảng cần đúng nguyên văn để báo lỗi. */}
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
  // Bị cắt thì KHÔNG có mã thoát nào để nói (tiến trình không bao giờ thoát),
  // nên `timedOut` — đặt true cho cả hết giờ và nút Dừng — vẫn là cờ đúng ở đây.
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
  // Nói lỗi bằng một câu tiếng Việt ở ĐẦU khung, traceback nguyên văn vẫn nằm cuối: in nhiều rồi mới lỗi thì nó ở tít dưới.
  const loi = giaiThichLoi(result.stderr);
  return (
    <>
      <div className={styles.meta}>
        <span>Thời gian chạy: {(result.durationMs / 1000).toFixed(2)} s</span>
        {result.chayO === 'may-chu' && <span data-chay-o="may-chu">Chạy trên máy chủ · Python {IDE_MAY_CHU_PYTHON}</span>}
        {/* Chỉ hiện khi thật sự phải xếp hàng; chạy ngay (0 ms) thì không thêm nhiễu. */}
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
      {/* Hai đường chạy cắt đầu ra theo HAI luật khác nhau, và nói chung một
          câu là nói sai một trong hai. Đường MÁY CHỦ: quá 1 MB thì máy chủ giết
          tiến trình. Đường TRÌNH DUYỆT (`cutBy` có giá trị): worker ngừng gom
          sau 60 000 ký tự mỗi luồng nhưng chương trình VẪN chạy — nói "đã bị
          dừng" ở đây là sai, và con số 1 MB cũng sai. */}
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

/**
 * Thông báo cho một lần chạy BỊ CẮT. Ba nguồn cắt, ba câu khác nhau — xem
 * `cutBy` trong src/lib/ide-runner.ts.
 *
 * CÂU CHỮ Ở ĐÂY LÀ PHẦN QUAN TRỌNG NHẤT, nên viết ra cả ba điều phải nói:
 *  1. chương trình CỦA NGƯỜI HỌC không tự dừng — không đổ lỗi cho hệ thống,
 *     không bắt họ đọc "Pyodide has suffered a fatal error" cho một dòng
 *     `while True:`;
 *  2. các biến (và phần đã in ra) của lần chạy đó đã mất — `terminate()` xoá
 *     sạch namespace lẫn MEMFS, nói trước thì họ không ngồi tìm kết quả;
 *  3. MÃ TRONG TRÌNH SOẠN THẢO VẪN CÒN NGUYÊN. Đây là lợi thế thật của kiến
 *     trúc này: Monaco sống ở main thread nên cắt worker không đụng tới mã.
 *     Đối chiếu: help article của CodeHS thừa nhận trình duyệt "becomes
 *     unresponsive and crashes" mà không hiện lấy một thông báo nào.
 */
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
        {/* Chỉ nói khi THẬT SỰ có đầu ra. Worker gửi đầu ra về theo từng đợt
            200 ms nên phần hiện bên dưới có thể thiếu đợt cuối cùng — nói ra
            chỗ đó, đừng để họ đếm dòng rồi tưởng mã mình sai. */}
        {(result.stdout || result.stderr) && (
          <p>Phần đã in ra tới lúc dừng vẫn ở bên dưới (có thể thiếu một chút ở cuối).</p>
        )}
        {/* Chỉ nhắc khi họ VỪA chờ hết 15 giây: lần sau không phải chờ nữa. */}
        {!boiNguoiHoc && (
          <p>Lần sau không cần chờ hết {giay} giây — nút “■ Dừng” cắt ngay lúc bạn bấm.</p>
        )}
      </div>
    );
  }

  // Không có `cutBy` = kết quả từ đường MÁY CHỦ (backend không biết trường
  // này). Giữ nguyên câu cũ: ở đó chương trình bị container cắt, client không
  // có nút dừng nào để mời họ bấm.
  if (result.timedOut) {
    return (
      <div className={`${styles.notice} ${styles.noticeWarn}`}>
        Hết giờ: chương trình chạy quá thời gian cho phép nên đã bị dừng.
      </div>
    );
  }

  return null;
}

/**
 * Trình soạn thảo DỰ PHÒNG: một <textarea> trần, hiện khi Monaco không lên.
 *
 * Vì sao phải có chứ không chỉ báo lỗi rồi thôi: /ide là thứ duy nhất còn demo
 * được trong buổi thử nghiệm USTH, và nút Chạy KHÔNG phụ thuộc Monaco — nó gửi
 * `codeRef.current` lên máy chủ. Mất tô màu cú pháp thì vẫn gõ và chạy được
 * Python; mất cả ô gõ thì mất trắng.
 *
 * Vì sao Monaco bị GỠ HẲN khi rơi vào đây (không giữ ẩn để nó lên sau rồi
 * đổi lại): editor tự hiện ra giữa lúc người ta đang gõ sẽ cướp con trỏ và
 * trông như trang hỏng — đúng lúc đang đứng trình bày. Thà đứng yên ở bản dự
 * phòng; muốn Monaco thì bấm "Thử lại" (tải lại trang, mã được giữ).
 */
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
        // Ctrl+Enter gắn ở đây vì phím tắt kia do Monaco cung cấp, mà Monaco
        // chính là thứ đang thiếu. Nhãn <kbd> trên nút Chạy vẫn nói đúng sự thật.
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
