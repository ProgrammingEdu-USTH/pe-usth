import { readFileSync } from 'node:fs';

const khoiDoc = (ctx) =>
  ctx.bai.flatMap((l) => (l.content_json.step_1?.read ?? []).flat());

export const BAN_DO = [
  {
    id: 'cong-du-doan-output',
    ten: 'Cổng dự đoán output — gõ dự đoán trước khi hiện ô "Kết quả:"',
    thucHien: 'frontend/src/lib/studio-lesson.ts:doanDuocOutput',
    mount: 'frontend/src/components/python-studio/screens/ReadScreen.tsx',
    manHinh: 'read',
    dem: (ctx) => khoiDoc(ctx).filter((b) => ctx.doanDuocOutput(b)).length,
    toiThieu: 100,
  },
  {
    id: 'bang-tung-buoc',
    ten: 'Bảng từng bước — vết tính sẵn, mở sau khi dự đoán',
    thucHien: 'scripts/pe-da/build.py:vet_cua_bai',
    mount: 'frontend/src/components/python-studio/screens/StepTrace.tsx',
    manHinh: 'read',
    duLieu: 'trace',
    dem: (ctx) => khoiDoc(ctx).filter((b) => b.trace).length,
    toiThieu: 30,
  },
  {
    id: 'o-vi-du-io',
    ten: 'Ô ví dụ đầu vào/đầu ra của bài tập',
    thucHien: 'scripts/pe-da/build.py:vi_du_io',
    mount: 'frontend/src/components/python-studio/screens/SandboxScreen.tsx',
    manHinh: 'sandbox',
    duLieu: 'task?.io',
    dem: (ctx) => ctx.bai.filter((l) => l.content_json.step_4?.task?.io).length,
    toiThieu: 100,
  },
  {
    id: 'nut-thu-trong-ide',
    ten: 'Nút "Thử ngay trong IDE" dưới ô Kết quả của màn đọc',
    thucHien: 'frontend/src/lib/studio-lesson.ts:maDeThu',
    mount: 'frontend/src/components/python-studio/screens/ReadScreen.tsx',
    manHinh: 'read',
    dem: (ctx) => khoiDoc(ctx).filter((b) => b.tryIt).length,
    toiThieu: 300,
  },
  {
    id: 'bai-tap-cham',
    ten: 'Bài tập chấm bằng ca chấm thật',
    thucHien: 'frontend/public/static/js/studio-harness.py:_studio_main',
    mount: 'frontend/src/components/python-studio/screens/SandboxScreen.tsx',
    manHinh: 'sandbox',
    duLieu: 'tests',
    dem: (ctx) => ctx.bai.filter((l) => l.content_json.step_4?.tests?.length).length,
    toiThieu: 120,
  },
  {
    id: 'trac-nghiem-cham',
    ten: 'Trắc nghiệm được chấm (tính vào XP)',
    thucHien: 'frontend/src/lib/studio-lesson.ts:screenVerdict',
    mount: 'frontend/src/components/python-studio/screens/McqScreen.tsx',
    manHinh: 'mcq',
    dem: (ctx) =>
      ctx.bai.reduce((n, l) => n + (l.content_json.step_2?.mcq?.length ?? 0), 0),
    toiThieu: 400,
  },
  {
    id: 'cong-luyen-tap',
    ten: 'Cổng luyện tập — phải viết thử mới xem được đáp án',
    thucHien: 'frontend/src/components/python-studio/screens/PracticeScreen.tsx',
    mount: 'frontend/src/components/python-studio/screens/PracticeScreen.tsx',
    manHinh: 'practice',
    dem: (ctx) =>
      ctx.bai.reduce((n, l) => n + (l.content_json.step_2?.practice?.length ?? 0), 0),
    toiThieu: 500,
  },
  {
    id: 'file-du-lieu',
    ten: 'Nạp file dữ liệu thật vào Pyodide trước khi chạy',
    thucHien: 'scripts/pe-da/build.py:KHOI_DU_LIEU',
    mount: 'frontend/public/static/js/studio-lesson.worker.js',
    manHinh: 'sandbox',
    duLieu: 'dataFiles',
    dem: (ctx) => ctx.bai.filter((l) => l.content_json.step_4?.dataFiles).length,
    toiThieu: 5,
  },
  {
    id: 'so-do-dom',
    ten: 'Sơ đồ dựng bằng DOM (chữ phóng to được, không phải PNG)',
    thucHien: 'scripts/pe-da/build.py:SO_DO_DOC',
    mount: 'frontend/src/components/python-studio/screens/ReadScreen.tsx',
    manHinh: 'read',
    duLieu: 'diagram',
    dem: (ctx) =>
      ctx.bai.flatMap((l) => (l.content_json.step_1?.read ?? []).flat())
        .filter((b) => b.type === 'diagram').length,
    toiThieu: 1,
  },
  {
    id: 'ba-phan',
    ten: 'Chia bài thành lý thuyết / thực hành / bài tập',
    thucHien: 'frontend/src/lib/studio-lesson.ts:phanCuaMan',
    mount: 'frontend/src/components/python-studio/screens/chrome.tsx',
    manHinh: 'mọi màn',
    dem: (ctx) => ctx.bai.length,
    toiThieu: 150,
  },

  {
    id: 'dap-an-mau-luyen-tap',
    ten: 'Màn luyện tập CHẠY ĐƯỢC: ô Chạy thử + so đầu ra với đáp án mẫu',
    thucHien: 'scripts/pe-da/check-pyodide.mjs:DAP_AN_MAU_KHONG_CHAY',
    mount: 'frontend/src/components/python-studio/screens/PracticeScreen.tsx',
    manHinh: 'practice',
    duLieu: 'answerCode',
    dem: (ctx) =>
      ctx.bai.reduce(
        (n, l) =>
          n + (l.content_json.step_2?.practice ?? []).filter((p) => p.answerCode).length,
        0,
      ),
    toiThieu: 50,
  },

  {
    id: 'alt-hinh',
    ten: 'Alt text THẬT cho hình (trình đọc màn hình đọc được nội dung biểu đồ)',
    thucHien: 'scripts/pe-da/build.py:alt_cua_hinh',
    mount: 'frontend/src/components/python-studio/screens/ReadScreen.tsx',
    manHinh: 'read',
    duLieu: 'alt',
    dem: (ctx) =>
      ctx.bai.reduce(
        (n, l) =>
          n +
          (l.content_json.step_1?.read ?? [])
            .flat()
            .filter(
              (b) =>
                b.type === 'figure' &&
                !String(b.alt ?? '').startsWith('Biểu đồ do đoạn code'),
            ).length,
        0,
      ),
    toiThieu: 50,
  },
  {
    id: 'cong-du-doan-hinh',
    ten: 'Cổng dự đoán hình — che biểu đồ tới khi người học nói trước nó trông thế nào',
    thucHien: 'frontend/src/lib/studio-lesson.ts:doanDuocHinh',
    mount: 'frontend/src/components/python-studio/screens/ReadScreen.tsx',
    manHinh: 'read',
    dem: (ctx) =>
      ctx.bai.reduce(
        (n, l) =>
          n +
          (l.content_json.step_1?.read ?? []).filter((man) =>
            man.some((b) => b.type === 'figure'),
          ).length,
        0,
      ),
    toiThieu: 50,
  },
  {
    id: 'on-gian-cach',
    ten: 'Ôn giãn cách — hỏi lại 1 câu ĐÃ SAI ở đầu một bài sau',
    thucHien: 'frontend/src/lib/spaced-review.ts:layCauOn',
    mount: 'frontend/src/components/python-studio/StudioLesson.tsx',
    manHinh: 'màn đầu',
    duLieu: 'cauOn',
    dem: (ctx) =>
      ctx.bai.reduce((n, l) => n + (l.content_json.step_2?.mcq?.length ?? 0), 0),
    toiThieu: 400,
  },
  {
    id: 'chon-giao-dien',
    ten: 'Chọn giao diện — lofi chill / Đài thiên văn, và sáng/tối, ngay trong bài học',
    thucHien: 'frontend/src/lib/giao-dien.ts:datGiaoDien',
    mount: 'frontend/src/components/lesson-chrome/LessonChrome.tsx',
    manHinh: 'thanh trên của mọi màn (từ 861px)',
    duLieu: 'ThemePicker',
    dem: (ctx) => ctx.bai.length,
    toiThieu: 170,
  },

  {
    id: 'nut-thu-ide-man-brief',
    ten: 'Nút "Thử ngay trong IDE" ở màn brief/explain',
    thucHien: 'frontend/src/lib/ide-brief-code.ts:chayDuocTrongIde',
    mount: 'frontend/src/components/python-studio/screens/ExplainScreen.tsx',
    manHinh: 'brief · explain',
    dem: (ctx) =>
      ctx.bai.filter(
        (l) => l.content_json.step_1?.brief || l.content_json.step_1?.explain,
      ).length,
    toiThieu: 0,
    chuaCoDuongToi:
      'Khoá 179 bài không có màn `brief` hay `explain` nào (0/179) — hai màn đó ' +
      'là của pe-v4 đã ẩn. Cổng và 12 ca test vẫn xanh vì chúng chạy trên dữ ' +
      'liệu pe-v4. Sẽ sống lại nguyên vẹn vào ngày pe-v4 bật lại.',
  },
  {
    id: 'quiz-route-chua-dung',
    ten: '8/11 route của quizzes.controller.ts',
    thucHien: 'src/quizzes/quizzes.controller.ts',
    mount: '',
    manHinh: '—',
    dem: () => 0,
    toiThieu: 0,
    chuaCoDuongToi:
      'Chỉ 3 route có đường tới (phát đề, nộp, trạng thái) qua ô đề ôn ở màn ' +
      'tổng kết. 8 route còn lại chưa có giao diện nào gọi. Hệ quả đã biết: mỗi ' +
      'lần nộp tạo một `review_quiz_results`, nên nó SẼ chặn đề ôn hằng ngày ' +
      'trong ngày đó nếu sau này có giao diện cho route ấy.',
  },
  {
    id: 'panel-mo-ta-ham-va-file',
    ten: 'Hai panel gập của màn bài tập: Mô tả hàm · File trong thư mục bài',
    thucHien:
      'frontend/src/components/python-studio/screens/SandboxScreen.tsx:contracts',
    mount: 'frontend/src/components/python-studio/screens/SandboxScreen.tsx',
    manHinh: 'sandbox',
    dem: (ctx) =>
      ctx.bai.filter(
        (l) => l.content_json.step_4?.contracts || l.content_json.step_4?.files,
      ).length,
    toiThieu: 0,
    chuaCoDuongToi:
      'Cả hai panel đọc `four?.contracts` và `four?.files` — hai khoá mà khoá ' +
      '179 bài KHÔNG phát ra lần nào (0/179), chúng là đường của pe-v4 (44 và ' +
      '11 trong 48 bài). Đừng lẫn với `contract` SỐ ÍT, có ở 52/179 bài pe-da: ' +
      'đó là hợp đồng ca chấm, một thứ khác hẳn. Giữ mã vì nó sống lại nguyên ' +
      'vẹn vào ngày pe-v4 bật lại, cùng lý do AGENTS.md giữ `scripts/pe-v4/**`.',
  },
  {
    id: 'cup-ky-nang',
    ten: 'Cúp kỹ năng: đạt lần một có cúp, đạt đề khác sau ít nhất 7 ngày thì lên vàng',
    thucHien: 'frontend/src/lib/cup.ts:viecCup',
    mount: 'frontend/src/components/cup/KeCupView.tsx',
    manHinh: '/cup',
    dem: () => {
      const doc = (f) => JSON.parse(readFileSync(new URL(`../src/quizzes/${f}`, import.meta.url), 'utf8'));
      const coCau = new Set(doc('post-test-bank.json').lessons.map((l) => l.lesson_code));
      return doc('module-test-units.json').units.filter((p) => p.codes.filter((m) => coCau.has(m)).length >= 8).length;
    },
    toiThieu: 5,
  },
  {
    id: 'boong-quan-sat',
    ten: 'Boong quan sát: trang chủ của giao diện "Đài thiên văn"',
    thucHien: 'frontend/src/components/dai-thien-van/BoongQuanSat.tsx',
    mount: 'frontend/src/app/dai-thien-van/page.tsx',
    manHinh: '/dai-thien-van',
    dem: () =>
      /export const THIEN_VAN_DOT_2: boolean = true;/.test(
        readFileSync(new URL('../frontend/src/lib/giao-dien.ts', import.meta.url), 'utf8'),
      )
        ? 1
        : 0,
    toiThieu: 0,
    chuaCoDuongToi:
      'Còn tối, chờ PR mở đợt 2 (TV-91): hằng số THIEN_VAN_DOT_2 còn false nên /dai-thien-van trả 404 cho máy ' +
      'không mang cookie xem trước pe-tv-thu.',
  },
  {
    id: 'phong-quan-trac',
    ten: 'Phòng quan trắc của giao diện "Đài thiên văn"',
    thucHien: 'frontend/src/components/dai-thien-van/PhongQuanTrac.tsx',
    mount: 'frontend/src/app/dai-thien-van/phong/page.tsx',
    manHinh: '/dai-thien-van/phong',
    dem: () =>
      /export const THIEN_VAN_DOT_2: boolean = true;/.test(
        readFileSync(new URL('../frontend/src/lib/giao-dien.ts', import.meta.url), 'utf8'),
      )
        ? 1
        : 0,
    toiThieu: 0,
    chuaCoDuongToi:
      'Còn tối, chờ PR mở đợt 2 (TV-91): hằng số THIEN_VAN_DOT_2 còn false nên /dai-thien-van/phong trả 404 cho máy ' +
      'không mang cookie xem trước pe-tv-thu.',
  },
  {
    id: 'o-stdin',
    ten: 'Ô nhập dữ liệu (stdin) cho chương trình của người học',
    thucHien: 'frontend/src/components/python-studio/runner/types.ts:stdin',
    mount: '',
    manHinh: '—',
    dem: (ctx) =>
      khoiDoc(ctx).filter((b) => b.type === 'code' && /\binput\s*\(/.test(b.code)).length,
    toiThieu: 0,
    chuaCoDuongToi:
      'Hợp đồng worker đã có trường `stdin` và một chú thích hẹn làm UI, nhưng ' +
      '0/508 khối code của khoá dùng `input(`. Không có người dùng nào — đừng ' +
      'dựng UI cho nó trước khi có bài cần.',
  },
];
