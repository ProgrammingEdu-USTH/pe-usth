'use client';

/*
 * StudyRoom — vỏ React của cảnh "Góc học" (trang chủ `/`).
 *
 * Cảnh là một hệ hoạt ảnh THEO LỐI RA LỆNH: bầu trời chạy theo đồng hồ, mười
 * mấy lớp vật cắt rời, chuyển màn bằng Web Animations, vùng bấm là đa giác SVG
 * vẽ theo viền từng vật. Viết lại nó thành React là tự nhận một mớ lỗi mới
 * không đổi lấy gì, nên React ở đây chỉ làm đúng ba việc:
 *
 *   1. cho engine một phần tử để ở, và một vòng đời sạch (StrictMode mount hai
 *      lần, Fast Refresh mount lại — `dispose()` phải dọn hết timer, vòng khung
 *      hình và listener, xem cuối engine.js);
 *   2. ĐI LẤY SỐ trước khi dựng cảnh, qua `apiFetch`;
 *   3. giữ `localStorage` (tên hiển thị) — engine không tự chạm vào, vì ở chế
 *      độ riêng tư `localStorage` NÉM LỖI chứ không trả null.
 *
 * ── VÌ SAO CHỈ GỌI KHI ĐÃ CÓ PHIÊN ─────────────────────────────────────────
 * Trang chủ là trang CÔNG KHAI. `apiFetch` gặp 401 sẽ thử refresh rồi rơi
 * xuống `ensureGuest()`, tức MỖI CON BOT quét web tạo một tài khoản khách:
 * bảng `users` phình, và hạn mức THROTTLE_GUEST_LIMIT (120 lượt/giờ/IP) cháy
 * đúng lúc cả phòng máy chung một NAT cần tài khoản thật. Nên ở đây: chỉ gọi
 * khi máy ĐÃ CÓ phiên (`hasStoredSession` trong `laySo`, `lib/so-nguoi-hoc.ts`).
 * Nhánh `test` còn một lớp thứ hai — `apiFetchSessionOnly`, gặp 401 thì dừng
 * chứ không tạo khách. Main CHƯA áp lớp đó (chủ dự án quyết 04/11: "vẫn để
 * trang web mở cho khách như hiện tại"), nên người có cờ phiên đã chết mở
 * trang chủ là nhận MỘT tài khoản khách mới. Bot thì không — chúng không có
 * phiên nào nên dừng ở `hasStoredSession`.
 * Khách vãng lai: 0 lời gọi mạng, và vẫn thấy ĐẦY ĐỦ căn phòng — chỉ các con
 * số là dấu "—". Bẫy này ghi trong AGENTS.md ("apiFetch gặp 401 là TỰ TẠO tài
 * khoản khách").
 *
 * ── VÌ SAO LẤY SỐ TRƯỚC RỒI MỚI DỰNG CẢNH ──────────────────────────────────
 * Vì engine đọc `state` MỘT LẦN lúc init (nó dựng 28 vùng bấm, nhãn, giấy nhớ
 * và màn mở đầu từ đó). Nhồi số vào sau nghĩa là init lại cả cảnh, tức phát lại
 * màn đèn bật — nhìn thấy được và rất khó chịu. Nên: chờ số (có trần thời gian
 * `TRAN_CHO_MS`, backend chết thì không ai phải nhìn màn hình trống), rồi dựng.
 */

import { useEffect, useRef, useState } from 'react';

import { hasStoredSession } from '@/lib/course-progress';
import { buildContent, EMPTY_USER, type LessonMetaRow, type ModuleRow } from '@/lib/goc-hoc';
import { choSoCoTran } from '@/lib/goc-hoc-cho-so';
import { KHOA_HO_SO } from '@/lib/ho-so/kho';
import { KHOA_CHUP } from '@/lib/ho-so/kieu';
import { laySo, lsGet, phienTrongMay, taiKhoanCua, type KetQua } from '@/lib/so-nguoi-hoc';

import { initStudyRoom } from './engine';
import { lofi } from './lofi';
import { SHELL_HTML } from './shell';
import '@/components/snow/snow.css';
import './scene.css';
import './scene-thien-van.css';

/** Trần chờ các lượt gọi số. Quá hạn thì dựng cảnh với số đang có. */
const TRAN_CHO_MS = 3000;

/** Màn mở đầu (đèn bật, 3,1 s) chạy một lần mỗi phiên trình duyệt; quay lại trang chủ thì vào thẳng phòng. */
const KHOA_DA_MO_DAU = 'pe-goc-hoc-da-mo-dau';
const daXemMoDau = () => {
  try {
    return sessionStorage.getItem(KHOA_DA_MO_DAU) === '1';
  } catch {
    return false;
  }
};
const ghiDaXemMoDau = () => {
  try {
    sessionStorage.setItem(KHOA_DA_MO_DAU, '1');
  } catch {
    /* lưu trữ bị chặn: màn mở đầu chạy lại, không hỏng gì */
  }
};

/** Bài nên mở tiếp theo hồ sơ người học. Máy chưa có gì về người này thì khỏi tải, để lần đầu ghé trang vẫn nhẹ. */
async function layHoSo() {
  if (!hasStoredSession(phienTrongMay()) && !lsGet(KHOA_CHUP) && !lsGet(KHOA_HO_SO)) return null;
  try {
    const [ke, doc, so] = await Promise.all([import('@/lib/ho-so/bai-ke'), import('@/lib/ho-so/doc'), import('@/lib/ky-nang/so-tay')]);
    return { ...ke.hoSoChoGocHoc(), soTay: so.tomTatSo(doc.docHoSo()) };
  } catch {
    return null; // tải hỏng: phòng dùng thứ tự khoá học như cũ
  }
}

/** Tên hiển thị người test tự đặt — xem màn Xếp hạng. Chỉ nằm trong máy họ. */
const LS_TEN = 'pe_goc_hoc_ten';

export type StudyRoomProps = {
  courseId: string;
  courseName: string;
  lessonUrl: string;
  modules: ModuleRow[];
  meta: LessonMetaRow[];
  /**
   * Link form góp ý, đã qua `feedbackHref()` ở trang (server). null = tắt
   * (biến môi trường đặt rỗng, hoặc giá trị không phải http/https). Trang này
   * là cửa vào của người thử, nên nó phải có đường tới form — bản bê từ nhánh
   * `test` (4d5f86d) mất đường đó và `feedback-link.test.mjs` đỏ.
   */
  feedbackUrl?: string | null;
};

export default function StudyRoom(props: StudyRoomProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  /** Cảnh thật đã dựng xong chưa — tới lúc đó khung giữ chỗ (máy chủ) còn hiện. */
  const [canhSan, setCanhSan] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let dispose: (() => void) | null = null;
    let huy = false;

    const total = props.modules.reduce((s, m) => s + m.lessons.length, 0);

    // Quá TRAN_CHO_MS thì dựng với người dùng trống; số thật về SAU thì dựng
    // LẠI một lần (`muon`) — bản cũ dùng Promise.race nên số về muộn bị vứt:
    // đo trên production, /api/enrolled 3 087 ms > 3 000 ⇒ cả phiên trang chủ
    // nói "chưa có phiên học" với người đã xong 2 bài. Xem lib/goc-hoc-cho-so.ts.
    const daXem = daXemMoDau();
    // Máy đã có phiên mà số chưa về thì nói "chưa đọc được", đừng nói "chưa có phiên học".
    const phienLuc = phienTrongMay();
    const duPhong = hasStoredSession(phienLuc) ? { ...EMPTY_USER, signedIn: true, taiKhoan: taiKhoanCua(phienLuc) } : EMPTY_USER;
    const huyCho = choSoCoTran<KetQua & { hoSo: Awaited<ReturnType<typeof layHoSo>> }>(
      /* Hồ sơ đọc SAU khi có số: bài đã xong của khoá Python nằm trong số đó. */
      laySo(props.courseId, total).then(async (so) => ({ ...so, hoSo: await layHoSo() })),
      TRAN_CHO_MS,
      { user: duPhong, done: [], hoSo: null },
      ({ user, done, hoSo }, muon) => {
        // Cleanup đã chạy (StrictMode, hoặc người dùng đi sang trang khác trong
        // lúc chờ): không được dựng cảnh lên một DOM đã bỏ.
        if (huy || !hostRef.current) return;
        // Dựng lại: gỡ cảnh đang chạy trước (bộ hẹn giờ, rAF, sự kiện).
        if (dispose) {
          dispose();
          dispose = null;
        }
        const content = buildContent({
          courseId: props.courseId,
          courseName: props.courseName,
          lessonUrl: props.lessonUrl,
          modules: props.modules,
          meta: props.meta,
          completed: new Set(done),
        });
        host.innerHTML = SHELL_HTML;
        dispose = initStudyRoom(host, {
          content,
          user,
          hoSo,
          feedback: props.feedbackUrl ?? null,
          // Lần dựng lại KHÔNG chạy lại màn mở đầu (đèn bật, 3,1 s): người học
          // đã xem nó, và nó có thể còn đang chạy dở lúc số về.
          boQuaMoDau: muon || daXem,
          ten: {
            doc: () => lsGet(LS_TEN),
            ghi: (v: string) => {
              try {
                if (v) localStorage.setItem(LS_TEN, v);
                else localStorage.removeItem(LS_TEN);
              } catch {
                /* chế độ riêng tư: không lưu được thì thôi, cảnh vẫn chạy */
              }
            },
          },
        });
        setCanhSan(true);
        ghiDaXemMoDau();
        /* Chạy nền: gửi câu trả lời khảo sát chưa kịp gửi, và nhận bản sửa ở máy khác. Lần mở sau phòng nói theo bản mới. */
        if (!muon && user.taiKhoan === 'that') void import('@/lib/ho-so/dong-bo').then((m) => m.dongBoKhaoSat()).catch(() => undefined);
      },
    );

    return () => {
      huy = true;
      huyCho();
      if (dispose) dispose();
      lofi.stop(); /* rời trang chủ thì nhạc dừng; dựng lại cảnh thì không */
      host.innerHTML = '';
    };
  }, [props.courseId, props.courseName, props.lessonUrl, props.modules, props.meta, props.feedbackUrl]);

  return (
    <>
      {/* KHUNG GIỮ CHỖ — dựng ở MÁY CHỦ, nên có trong HTML đầu tiên: ảnh phòng
          dưới lớp tối, đúng khung hình đầu của màn mở đầu (xem scene.css,
          `.gh-cho`). Trước khi có nó, HTML chỉ là div rỗng và ảnh phòng chỉ
          được YÊU CẦU sau khi JS dựng xong cảnh: FCP = LCP = 3,4 s trên điện
          thoại giả lập. Nó là ANH EM của host, KHÔNG nằm trong host: engine ghi
          đè `host.innerHTML`, mà React không được sở hữu nút nào ở đó. #app
          (position:fixed, đứng sau trong DOM) phủ lên nó ngay khi dựng xong;
          gỡ nó là việc dọn dẹp, không phải bước chuyển cảnh. */}
      {!canhSan && (
        <div className="gh-cho" aria-hidden="true">
          {/* next/image vô dụng ở đây: vị trí ảnh là phép tính chép từ
              layout() bằng CSS, và ảnh này chính là ảnh #roomImg của cảnh
              (cùng URL ⇒ cảnh dùng lại bản đã tải). */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="gh-cho-phong" src="/goc-hoc/room.webp" alt="" fetchPriority="high" />
          <div className="gh-cho-toi" />
        </div>
      )}
      {/* data-tv-surface: trang chủ nhận giao diện "Đài thiên văn" ở mức HUD
          (xem scene-thien-van.css). Gắn ở đây — phần tử React sở hữu, có trong
          HTML máy chủ — chứ không phải trong cảnh: engine ghi đè
          `host.innerHTML` nhưng không đụng thuộc tính của chính host. */}
      <div ref={hostRef} data-tv-surface="" />
    </>
  );
}
