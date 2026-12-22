'use client';

// Bản CHẠY THẬT của màn Stitch "3. SANDBOX": cùng bố cục với Sandbox.tsx (khối
// code — thanh chạy — console — bảng kiểm thử) nhưng code là ô soạn thảo được
// và kết quả đến từ Pyodide trong Web Worker, không phải dữ liệu soạn sẵn.
// Sandbox.tsx giữ nguyên cho trang xem trước; bài học thật dùng file này.
import { useEffect, useId, useRef, useState } from 'react';

import CodeKeys from '@/components/code-input/CodeKeys';
import { useCodeTyping } from '@/components/code-input/use-code-typing';
import { doCuonKetQua } from '@/lib/ide-output-scroll';
import { tamNhin } from '@/lib/keo-vao-man';
import { NHAN_KET_QUA_CU } from '@/lib/run-freshness';

import styles from './exercises.module.css';
import Console, { ConsoleLine } from './Console';

export interface SandboxTestRow {
  label: string;
  detail?: string;
  status: 'pass' | 'fail' | 'pending';
}

export interface SandboxEditorProps {
  filename?: string;
  langTag?: string;
  code: string;
  onCodeChange: (code: string) => void;
  running: boolean;
  /** Chạy thử: chỉ xem output, không chấm. */
  onRun: () => void;
  onStop: () => void;
  /** Có lời giải mẫu thì hiện nút xem — bài nào không có thì bỏ trống. */
  onShowSolution?: () => void;
  /** Đã chèn lời giải mẫu đè lên mã của người học: đường lấy lại mã đó. */
  onRestoreMine?: () => void;
  consoleLines: ConsoleLine[] | null;
  consoleMeta?: string;
  /**
   * PNG (base64) của những Figure chương trình vừa dựng ra, do
   * `studio-harness.py` xuất.
   *
   * Vì sao cần: trước bản này một bài biểu đồ chạy xong chỉ nhận lại dòng chữ
   * "[matplotlib] 3 Figure được tạo" — hình trên màn đọc là PNG người soạn giáo
   * trình xuất sẵn, nên sửa một dòng code rồi chạy lại thì KHÔNG thấy gì đổi.
   */
  figures?: string[];
  tests: SandboxTestRow[];
  /**
   * Kết quả đang hiện là của BẢN CODE TRƯỚC: người học đã sửa ô soạn mã mà
   * chưa bấm Chạy lại. Ô kết quả tự làm mờ và nói thẳng điều đó ra.
   *
   * Phép so nằm ở `ketQuaLaCu` trong lib/run-freshness.ts, không ở đây: màn
   * này không biết lần chạy gần nhất đã gửi mã gì, và cũng không nên biết.
   */
  stale?: boolean;
  disabled?: boolean;
  /** Chữ mờ khi ô còn trống — bài không có code khởi tạo thì nói rõ ô này dùng làm gì. */
  placeholder?: string;
  /**
   * Câu thay cho "x/y ca kiểm thử đạt" khi bài KHÔNG có ca nào. Phải truyền từ
   * ngoài: thiếu `tests` có nhiều lý do khác nhau (bài quy trình làm trên máy,
   * bài đọc chạy thử tự do) và trước đây chỗ này ghi cứng một lý do duy nhất
   * nên nó nói sai cho các lý do còn lại.
   */
  noTestsHint?: string;
}

const STATUS_STYLE: Record<SandboxTestRow['status'], { bg: string; text: string; label: string }> = {
  pass: { bg: 'var(--st-ok-bg)', text: 'var(--st-ok-text)', label: '✓ Đạt' },
  fail: { bg: 'var(--st-err-bg)', text: 'var(--st-err-text)', label: '✕ Chưa đạt' },
  pending: { bg: 'var(--edu-card-bg)', text: 'var(--edu-t3)', label: '• Chưa chạy' },
};

export default function SandboxEditor({
  filename = 'solution.py',
  // KHÔNG ghi số phiên bản vào đây. Nhãn này chỉ là bản dự phòng cho lúc runtime
  // CHƯA nói nó là bản nào, nên nó luôn hiện trước lần chạy đầu — và nó từng ghi
  // "CPython 3.12", con số của ảnh Docker python:3.12-slim đã bỏ. Người học mở
  // bài thấy 3.12, chạy một lần rồi thấy 3.14.2. Không có số thì không sai được.
  langTag = 'CPython',
  code,
  onCodeChange,
  running,
  onRun,
  onStop,
  onShowSolution,
  onRestoreMine,
  consoleLines,
  consoleMeta,
  figures,
  tests,
  stale,
  disabled,
  placeholder,
  noTestsHint = 'Bài này không có ca kiểm thử tự động',
}: SandboxEditorProps) {
  const passed = tests.filter((t) => t.status === 'pass').length;
  const truot = tests.find((t) => t.status === 'fail');
  // Python báo lỗi thì dòng lỗi đứng đầu ô kết quả đã là câu trả lời; tóm tắt ca trượt lúc đó chỉ đẩy nó xuống.
  const coLoi = Boolean(consoleLines?.some((l) => l.tone === 'err'));
  const hintId = useId();
  // Tab trong ô này thụt lề chứ không nhảy focus, nên tự nó là một BẪY BÀN PHÍM
  // (WCAG 2.1.2): người dùng bàn phím vào được mà không ra được. Cách thoát quen
  // thuộc của các trình soạn mã trên web: nhấn Escape để "nhả" Tab một lần, rồi
  // Tab đi tiếp như bình thường. Shift+Tab luôn nhường cho trình duyệt nên lúc
  // nào cũng còn một đường lùi ra khỏi ô, kể cả khi chưa biết mẹo Escape.
  const [tabEscapes, setTabEscapes] = useState(false);
  const codeRef = useRef<HTMLTextAreaElement>(null);
  useCodeTyping(codeRef);

  // KẾT QUẢ VỪA VỀ PHẢI NẰM TRONG MÀN. Ở 390×844 ô "KẾT QUẢ CHẠY" hiện ra ở y = 780–918 trong khi
  // thanh dưới dính che từ y 755: bấm "Chạy thử" xong, ảnh chụp GIỐNG HỆT trước khi bấm (đo 16/11,
  // hai bài; cùng lỗi đã sửa cho /ide ở 04/11, `lib/ide-output-scroll.ts`). Cuộn khi `running` đi từ
  // true → false chứ không lúc bấm: trong lúc chạy nút "■ Dừng" phải còn trong tầm tay.
  const ketQuaRef = useRef<HTMLDivElement>(null);
  const dangChayRef = useRef(false);
  // Hình của lần chạy vừa bấm còn đang giải mã. Quay lại màn này sau đó thì `<img>` dựng lại và cũng bắn `onLoad`, nhưng
  // lúc ấy không ai vừa bấm gì: cuộn là kéo người học khỏi đề bài họ đang mở lại để đọc.
  const choHinhRef = useRef(false);
  const hinhRef = useRef<HTMLImageElement>(null);
  const cuonToiKetQua = () => {
    const el = ketQuaRef.current;
    if (!el) return;
    // Hình có thể giải mã xong TRƯỚC effect bên dưới. Hai lượt cuộn mượt mà mỗi lượt nhắm một đích thì lượt sau thắng, và
    // hình nằm trọn dưới thanh nút (đo 22/12/2026, 390×664), nên lượt nào cũng phải tính tới hình đã có.
    const hinh = hinhRef.current;
    const nguong = hinh?.complete && hinh.naturalHeight
      ? hinh.getBoundingClientRect().bottom - el.getBoundingClientRect().top
      : undefined;
    const thanhDuoi = document.querySelector('[data-thanh-duoi]');
    const caoThay = thanhDuoi ? thanhDuoi.getBoundingClientRect().top : window.innerHeight;
    const r = el.getBoundingClientRect();
    let delta = doCuonKetQua(r.top, r.bottom, caoThay, nguong);
    // Hình cao hơn màn (điện thoại nằm ngang) thì lỗi và ca trượt được ưu tiên: chúng đứng đầu ô, đừng cuộn qua.
    if (truot || coLoi) delta = Math.min(delta, r.top - tamNhin().tren);
    if (delta <= 0) return;
    const giamChuyenDong = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollBy({ top: delta, behavior: giamChuyenDong ? 'auto' : 'smooth' });
  };
  useEffect(() => {
    const vuaXong = dangChayRef.current && !running;
    dangChayRef.current = running;
    if (running) choHinhRef.current = true;
    if (vuaXong) cuonToiKetQua();
  }, [running]);

  return (
    <div>
      <div className={styles.codeCard}>
        <div className={styles.codeHeader}>
          <div className={styles.dots}><i /><i /><i /></div>
          <span className={styles.filename}>{filename}</span>
          <span className={styles.langTag}>{langTag}</span>
        </div>
        <textarea
          ref={codeRef}
          className={styles.codeBody}
          aria-label="Trình soạn mã Python"
          aria-describedby={hintId}
          spellCheck={false}
          // Bàn phím điện thoại mặc định viết hoa đầu dòng: `print` thành `Print` rồi báo NameError.
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          placeholder={placeholder}
          value={code}
          disabled={disabled}
          onChange={(e) => onCodeChange(e.target.value)}
          style={{
            width: '100%',
            // KHÔNG đặt `minHeight` ở đây: style nội tuyến thắng CSS nên khổ điện thoại không thể thu ô
            // lại để nút "▶ Chạy thử" vào được màn đầu. Chiều cao tối thiểu nằm ở
            // `textarea.codeBody` (exercises.module.css): 248 ở desktop = 220 cũ + padding dọc 2×14
            // (border-box), và `clamp(…, 22svh, 248px)` ở khổ điện thoại.
            resize: 'vertical',
            border: 0,
            // KHÔNG đặt outline:none ở đây. Bản trước có, và vì style nội tuyến
            // thắng mọi quy tắc CSS nên không cách nào vẽ lại vòng focus —
            // người dùng bàn phím vào ô này là mất dấu con trỏ (WCAG 2.4.7).
            // Vòng focus nay do .codeBody:focus-visible trong
            // exercises.module.css vẽ.
            color: 'var(--st-syn-plain)',
            background: 'transparent',
            fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
            // KHÔNG đặt fontSize ở đây. Cỡ chữ của ô này nằm ở `.codeBody` (13px) và
            // `textarea.codeBody` trong @media điện thoại (16px — sàn của iOS Safari,
            // xem `o-go-16px.test.mjs`). Bản trước ghi `fontSize: 13` ở đây, mà style
            // nội tuyến thắng mọi quy tắc CSS không `!important`: sàn 16px của #155 bị
            // vô hiệu, ô vẫn 13px trên điện thoại (đo 16/11/2026, 390×844).
            lineHeight: 1.7,
            // Tab thay vì nhảy focus: đang gõ code thụt lề là chuyện thường.
            tabSize: 4,
          }}
          onBlur={() => setTabEscapes(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setTabEscapes(true);
              return;
            }
            if (e.key !== 'Tab') {
              // Gõ tiếp là lại muốn thụt lề: thu hồi quyền thoát đã mở.
              if (tabEscapes) setTabEscapes(false);
              return;
            }
            if (e.shiftKey || tabEscapes) {
              setTabEscapes(false);
              return; // không preventDefault → trình duyệt tự chuyển focus
            }
            e.preventDefault();
            const el = e.currentTarget;
            const at = el.selectionStart;
            onCodeChange(code.slice(0, at) + '    ' + code.slice(el.selectionEnd));
            requestAnimationFrame(() => el.setSelectionRange(at + 4, at + 4));
          }}
        />
        <CodeKeys target={codeRef} disabled={disabled} />
      </div>
      <div className={styles.runRow}>
        <button
          type="button"
          className={styles.runBtn}
          onClick={() => {
            if (running) return onStop();
            codeRef.current?.blur(); // hạ bàn phím ảo: để nguyên thì nó che ô kết quả
            onRun();
          }}
          disabled={disabled}
        >
          {/* Ký hiệu ■/▶ chỉ là hình: để trần thì trình đọc màn hình đọc thành
              "black square"/"black right-pointing triangle" trước tên nút. */}
          <span aria-hidden="true">{running ? '■' : '▶'}</span> {running ? 'Dừng' : 'Chạy thử'}
        </button>
        {onShowSolution && (
          <button type="button" className={styles.chip} onClick={onShowSolution}>
            Xem lời giải mẫu
          </button>
        )}
        {onRestoreMine && (
          <button type="button" className={styles.chip} onClick={onRestoreMine}>
            ↩ Lấy lại mã của tôi
          </button>
        )}
        {/* Kết quả chấm phải được ĐỌC LÊN: trước đây chỉ có màu và dấu ✓/✕ đổi,
            người dùng trình đọc màn hình bấm "Chạy thử" rồi không biết gì xảy ra. */}
        <span className={styles.runHint} role="status">
          {tests.length ? `${passed}/${tests.length} ca kiểm thử đạt` : noTestsHint}
        </span>
      </div>
      {/* Vừa là nội dung aria-describedby (đọc khi focus vào ô) vừa là vùng
          sống: đổi câu lúc Escape được nhấn để người dùng biết mẹo đã ăn.

          Nằm SAU hàng nút (không phải giữa ô soạn mã và nút): dòng này biến mất khi ô mất focus, mà bấm
          chuột vào "Chạy thử" làm ô mất focus ngay lúc nhấn. Đứng trên nút thì nút nhảy lên trước khi nhả
          chuột và cú bấm đầu bị nuốt (đo 26/11/2026).

          Nằm NGOÀI .codeCard để
          `.codeCard:focus-within ~ .editorHint` hiện nó thành một dòng chữ
          THẬT khi ô soạn mã đang được focus: người dùng bàn phím không dùng
          trình đọc màn hình cũng cần biết mẹo Escape, nếu chỉ để srOnly thì
          với họ đây vẫn là bẫy bàn phím (WCAG 2.1.2 đòi "phải CHỈ cho người
          dùng cách thoát", không chỉ riêng người dùng trình đọc màn hình). */}
      <p id={hintId} className={styles.editorHint} role="status">
        {tabEscapes
          ? 'Đã nhả Tab: nhấn Tab để chuyển ra khỏi trình soạn mã.'
          : 'Tab thụt lề 4 dấu cách. Nhấn Escape rồi Tab để chuyển ra khỏi trình soạn mã; Shift+Tab lùi về điều khiển trước.'}
      </p>


      {/* XUẤT XỨ của ô kết quả, và nó là trạng thái CHỨ KHÔNG phải một sơ đồ.
          Bài PY01 hỏi thẳng: "Nếu không bấm chạy lại, output đang nhìn thuộc
          bản code nào?" — trước bản này màn hình không có chỗ nào trả lời, nên
          người học sửa một dòng rồi đọc tiếp console bên dưới như thể nó là kết
          quả của bản vừa sửa. Console vẫn nguyên màu, bảng ca kiểm thử vẫn ✓
          xanh, dòng "123 ms" vẫn đứng đó.

          Băng chữ này ở ĐỘ TƯƠNG PHẢN ĐẦY ĐỦ và mang `role="status"` — nó mới
          là thứ chở thông tin. Phần làm mờ bên dưới chỉ là lớp nhắc lại bằng
          thị giác, nên nó được phép nhạt; nếu làm ngược (chỉ mờ, không chữ) thì
          với người dùng trình đọc màn hình không có gì xảy ra cả. */}
      {stale && (
        <p className={styles.staleNotice} role="status">
          <span aria-hidden="true">⟳ </span>
          {NHAN_KET_QUA_CU}
        </p>
      )}

      <div ref={ketQuaRef} className={stale ? styles.staleResult : undefined}>
        {/* Bảng ca kiểm thử nằm dưới ô kết quả, trên điện thoại là ngoài màn: chỉ thấy "không in ra gì" mà không biết
            sai ở đâu. Câu này là thứ đầu tiên hiện ra sau khi chạy. */}
        {truot && !coLoi && !running && (
          <p className={styles.failSummary}>
            <strong>
              Đạt {passed}/{tests.length} ca.
            </strong>{' '}
            {truot.label}{truot.detail ? `: ${truot.detail}` : ''}
          </p>
        )}
        <Console
          title="KẾT QUẢ CHẠY"
          meta={consoleMeta}
          running={running}
          lines={consoleLines}
          // Dùng `filename` chứ không ghi cứng "solution.py": màn Thử thách độc
          // lập truyền filename="main.py", nên ô này từng ghi `main.py` ở đầu rồi
          // hứa chạy `solution.py` ở ngay dưới — hai tên cho một file.
          placeholder={`Bấm "Chạy thử" để thực thi ${filename} ngay trong trình duyệt.`}
        />

        {!!figures?.length && (
          // Hình do CHÍNH chương trình vừa chạy dựng ra, không phải ảnh soạn sẵn
          // của bài. Đặt ngay dưới console vì nó là một phần của "kết quả chạy".
          //
          // `data:` URI thì CSP cho qua: `img-src 'self' data: blob: https:`
          // trong frontend/next.config.ts.
          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--edu-t3)', marginBottom: 8, letterSpacing: '.04em' }}>
              {figures.length > 1 ? `${figures.length} HÌNH VỪA VẼ` : 'HÌNH VỪA VẼ'}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              {figures.map((png, i) => (
                // `next/image` không làm gì được ở đây: nguồn là `data:` URI vừa
                // sinh trong trình duyệt, không phải file để tối ưu hay CDN để
                // cache. Dùng <Image> là thêm một lớp bọc rồi vẫn phải
                // `unoptimized`. Chỉ thị phải nằm NGAY TRÊN thẻ — để nó trên khối
                // chú thích này thì nó trỏ vào một dòng comment, thành "unused
                // directive" mà cảnh báo cũ vẫn còn.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={i}
                  src={`data:image/png;base64,${png}`}
                  // Hình đứng dưới ô kết quả và chỉ có chiều cao sau khi giải mã xong, nên cuộn thêm ở đây.
                  ref={i === 0 ? hinhRef : undefined}
                  onLoad={
                    i === 0
                      ? () => {
                          if (!choHinhRef.current) return;
                          choHinhRef.current = false;
                          cuonToiKetQua();
                        }
                      : undefined
                  }
                  // Người dùng trình đọc màn hình không thấy được biểu đồ; nói ra
                  // thứ duy nhất chắc chắn đúng là nó là hình thứ mấy của lần
                  // chạy nào. Nội dung biểu đồ thì console và `notes` đã tả.
                  alt={figures.length > 1 ? `Hình ${i + 1} do chương trình vừa vẽ` : 'Hình do chương trình vừa vẽ'}
                  style={{
                    maxWidth: '100%',
                    // Nền trắng CỐ ĐỊNH: matplotlib xuất PNG nền trong suốt ở một
                    // số style, và trên giao diện tối thì trục với chữ đen biến
                    // mất hẳn.
                    background: '#fff',
                    borderRadius: 8,
                    border: '1px solid var(--edu-line, rgba(0,0,0,.12))',
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {tests.length > 0 && (
          <div style={{ marginTop: 16, background: 'var(--edu-card-bg)', borderRadius: 12, padding: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--edu-t1)', marginBottom: 10 }}>
              Kiểm thử &nbsp;
              <span style={{ color: 'var(--edu-t3)', fontWeight: 500 }}>
                {passed}/{tests.length} đạt
              </span>
            </div>
            {/* Danh sách thật (ul/li): trình đọc màn hình đọc được "3 mục" thay vì
                một chuỗi div không rõ đâu là hết. */}
            <ul style={{ display: 'flex', flexDirection: 'column', gap: 8, listStyle: 'none', margin: 0, padding: 0 }}>
              {tests.map((t, i) => {
                const style = STATUS_STYLE[t.status];
                return (
                  <li
                    key={i}
                    style={{
                      background: 'var(--edu-panel-bg-solid)',
                      border: '1px solid var(--edu-sidebar-border)',
                      borderRadius: 8,
                      padding: '8px 12px',
                      fontSize: 13,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                      <span style={{ color: 'var(--edu-t1)' }}>{t.label}</span>
                      <span
                        className={styles.testStatus}
                        style={{ background: style.bg, color: style.text }}
                      >
                        {style.label}
                      </span>
                    </div>
                    {/* THỨ BẬC, không phải thẩm mỹ. Nhãn ở trên chỉ GỌI TÊN đầu
                        vào ("Mã ngắn"); dòng này mới nói VÌ SAO ca trượt ("Cần
                        có 3 nhưng nhận 0"). Nó từng ở 12px/--edu-t3 (5,46:1)
                        trong khi nhãn ở 13px/--edu-t1 (17,14:1) — tức phần
                        mang thông tin bị làm NHỎ NHẤT và NHẠT NHẤT trong cả
                        bảng, ở 460 ca / 138 bài. Van der Kleij: phản hồi CÓ
                        GIẢI THÍCH d = 0,49, chỉ đúng/sai d = 0,05 — đây đúng
                        là phần 0,49. Cùng lỗi đã ghi cho lời giải thích phương
                        án trắc nghiệm (từng bị opacity .55).
                        --edu-t2 (8,93:1) chứ không --edu-t1: nó vẫn là hàng
                        phụ của nhãn, chỉ không được là hàng mờ nhất. */}
                    {t.detail && t.status !== 'pending' && (
                      <div style={{ fontSize: 13, color: 'var(--edu-t2)', marginTop: 4 }}>{t.detail}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
