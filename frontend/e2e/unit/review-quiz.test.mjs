import { strict as assert } from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

import {
  apDungChon,
  cauCuaCong,
  daChonHet,
  DE_MAX,
  DE_MIN,
  docDe,
  docDeDangLam,
  docDeKhoiPhuc,
  docKetQua,
  docTrangThai,
  ghiDeDangLam,
  goiDapAn,
  HAN_GIU_DE_MS,
  khoaLuuDe,
  nhanDiem,
  soBaiConThieu,
  soCauTrongDe,
  thongDiepLoi,
  viTriDung,
  xoaDeDangLam,
} from '../../src/lib/review-quiz.ts';

const doc = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

const NGUON_SERVICE = doc('../../../src/quizzes/quizzes.service.ts');
const NGUON_CONTROLLER = doc('../../../src/quizzes/quizzes.controller.ts');
const NGUON_O = doc('../../src/components/python-studio/ReviewQuiz.tsx');
const NGUON_RECAP_SCREEN = doc('../../src/components/python-studio/screens/RecapScreen.tsx');
const NGUON_RECAP = doc('../../src/components/lesson-chrome/exercises/Recap.tsx');

const TT_MOT_BAI = {
  ok: true,
  lessons_completed: 1,
  lessons_counted: 1,
  questions_available: 3,
  min_questions: 5,
  can_quiz: false,
};
const TT_HAI_BAI = {
  ok: true,
  lessons_completed: 2,
  lessons_counted: 2,
  questions_available: 6,
  min_questions: 5,
  can_quiz: true,
};

test('xong 1 bài (3 câu / ngưỡng 5) → còn thiếu đúng 1 BÀI, không phải 2 câu', () => {
  const tt = docTrangThai(TT_MOT_BAI);
  assert.equal(soBaiConThieu(tt), 1);
  const cau = cauCuaCong(tt);
  assert.match(cau, /thêm 1 bài/);
  assert.match(cau, /5 câu/);
  assert.match(cau, /3 câu/);
});

test('ngưỡng 5 câu với bài 2 câu mỗi bài → 2 bài, không phải 1', () => {
  const tt = docTrangThai({ ...TT_MOT_BAI, lessons_counted: 1, questions_available: 2 });
  assert.equal(soBaiConThieu(tt), 2);
  assert.match(cauCuaCong(tt), /thêm 2 bài/);
});

test('đã đủ → 0 bài thiếu, và câu ở cổng mời làm kèm số câu của đề', () => {
  const tt = docTrangThai(TT_HAI_BAI);
  assert.equal(soBaiConThieu(tt), 0);
  const cau = cauCuaCong(tt);
  assert.match(cau, /Đề 6 câu/);
  assert.match(cau, /2 bài/);
  assert.match(cau, /một lần/);
});

test('chưa bài nào góp câu → KHÔNG đo được (null), không phải "thiếu 0 bài"', () => {
  const tt = docTrangThai({
    ok: true,
    lessons_completed: 1,
    lessons_counted: 0,
    questions_available: 0,
    min_questions: 5,
    can_quiz: false,
  });
  assert.equal(soBaiConThieu(tt), null);
  const cau = cauCuaCong(tt);
  assert.doesNotMatch(cau, /thêm 0 bài/);
  assert.match(cau, /chưa có câu trắc nghiệm/i);
});

test('cổng tin `can_quiz` của MÁY CHỦ, không tự tính lại', () => {
  const tt = docTrangThai({ ...TT_HAI_BAI, can_quiz: false });
  assert.equal(tt.moDuoc, false);
  assert.doesNotMatch(cauCuaCong(tt), /^Đề/);
});

test('status hỏng hình dạng → null, không phải một đối tượng toàn số 0', () => {
  for (const rac of [null, undefined, 42, 'ok', {}, { ok: true }, { questions_available: 3 }]) {
    assert.equal(docTrangThai(rac), null, JSON.stringify(rac));
  }
});

test('soCauTrongDe kẹp đúng như `sampleSize()` của máy chủ', () => {
  assert.equal(soCauTrongDe(6), 6);
  assert.equal(soCauTrongDe(10), 10);
  assert.equal(soCauTrongDe(36), 10);
  assert.equal(soCauTrongDe(5), 5);
});

test('DE_MIN/DE_MAX phải KHỚP SAMPLE_MIN/SAMPLE_MAX trong cây mã backend', () => {
  const lay = (ten) => {
    const m = NGUON_SERVICE.match(new RegExp(`const ${ten} = (\\d+)`));
    assert.ok(m, `không tìm thấy hằng ${ten} ở backend — phép so này đang chứng minh số 0`);
    return Number(m[1]);
  };
  assert.equal(DE_MIN, lay('SAMPLE_MIN'));
  assert.equal(DE_MAX, lay('SAMPLE_MAX'));
  assert.ok(lay('MIN_POOL') > 0);
  assert.doesNotMatch(doc('../../src/lib/review-quiz.ts'), /(?:const|let)\s+MIN_POOL/);
});

test('docDe giữ `index` của máy chủ và bỏ câu hỏng', () => {
  const de = docDe({
    ok: true,
    quiz_id: 77,
    questions: [
      { index: 0, question: 'Q0', options: ['a', 'b', 'c'] },
      { index: 1, question: 'Q1' },
      { index: 2, question: 'Q2', options: ['x', 'y'] },
    ],
  });
  assert.equal(de.quizId, 77);
  assert.equal(de.cauHoi.length, 2);
  assert.deepEqual(
    de.cauHoi.map((q) => q.index),
    [0, 2],
  );
});

test('docDe trả null khi không có câu nào dùng được', () => {
  assert.equal(docDe({ ok: true, quiz_id: 1, questions: [] }), null);
  assert.equal(docDe({ ok: true, questions: [{ question: 'Q', options: ['a'] }] }), null);
  assert.equal(docDe(null), null);
});

test('goiDapAn gửi mảng ĐỦ ĐỘ DÀI, giữ nguyên thứ tự và cả chỗ trống', () => {
  assert.deepEqual(goiDapAn([2, null, 0], 3), [2, null, 0]);
  assert.deepEqual(goiDapAn([1], 3), [1, null, null]);
  assert.equal(goiDapAn([1, 2, 3], 3).length, 3);
});

test('daChonHet chặn nút Nộp khi còn câu trống', () => {
  assert.equal(daChonHet([0, 1, 2], 3), true);
  assert.equal(daChonHet([0, null, 2], 3), false);
  assert.equal(daChonHet([0, 1], 3), false);
  assert.equal(daChonHet([0, 0, 0], 3), true);
  assert.equal(daChonHet([], 0), false);
});

test('docKetQua đọc điểm + chi tiết đã chấm', () => {
  const kq = docKetQua({
    ok: true,
    score: 2,
    total: 3,
    detail: [
      { question: 'Q0', given: 1, correct: 1, is_correct: true, explanation: 'vì vậy' },
      { question: 'Q1', given: 0, correct: 2, is_correct: false, explanation: null },
      'rác',
    ],
  });
  assert.equal(kq.diem, 2);
  assert.equal(kq.tong, 3);
  assert.equal(kq.chiTiet.length, 2);
  assert.equal(kq.chiTiet[0].dung, true);
  assert.equal(kq.chiTiet[0].giaiThich, 'vì vậy');
  assert.equal(kq.chiTiet[1].dung, false);
  assert.equal(kq.chiTiet[1].giaiThich, null);
  assert.equal(docKetQua({ ok: true }), null);
});

test('nhanDiem luôn kèm MẪU SỐ, không bao giờ phần trăm', () => {
  assert.equal(nhanDiem({ diem: 3, tong: 5, chiTiet: [] }), '3/5 câu đúng');
  assert.doesNotMatch(nhanDiem({ diem: 3, tong: 5, chiTiet: [] }), /%/);
});

test('viTriDung nhận cả số lẫn chữ, và null khi không khớp', () => {
  assert.equal(viTriDung(1, ['a', 'b', 'c']), 1);
  assert.equal(viTriDung(9, ['a', 'b']), null);
  assert.equal(viTriDung(-1, ['a', 'b']), null);
  assert.equal(viTriDung(' B ', ['a', 'b']), 1);
  assert.equal(viTriDung('z', ['a', 'b']), null);
});

test('thongDiepLoi không bao giờ trả chuỗi rỗng', () => {
  assert.equal(
    thongDiepLoi({ error: { status: 400, message: 'Chưa đủ câu hỏi để tạo quiz' } }, 400),
    'Chưa đủ câu hỏi để tạo quiz',
  );
  assert.equal(thongDiepLoi({ message: 'Quiz này đã được nộp' }, 409), 'Quiz này đã được nộp');
  assert.equal(thongDiepLoi({ message: ['sai ô A', 'sai ô B'] }, 400), 'sai ô A');
  for (const [body, status] of [
    [null, 500],
    [{}, 502],
    [{ error: { message: '  ' } }, 409],
  ]) {
    assert.ok(thongDiepLoi(body, status).length > 10, `status ${status}`);
  }
});

test('ô đề ôn ĐƯỢC MOUNT ở màn tổng kết, cho CẢ HAI nhánh của màn đó', () => {
  assert.match(NGUON_RECAP_SCREEN, /import ReviewQuiz from '\.\.\/ReviewQuiz'/);
  assert.equal((NGUON_RECAP_SCREEN.match(/extra=\{deOn\}/g) ?? []).length, 2);
  assert.match(NGUON_RECAP_SCREEN, /completed \? <ReviewQuiz/);
});

test('ô đề ôn nằm TRƯỚC nút "Hoàn thành" trong Recap', () => {
  const viTriExtra = NGUON_RECAP.indexOf('{extra}');
  const viTriNut = NGUON_RECAP.indexOf('onClick={onFinish}');
  assert.ok(viTriExtra > 0, 'Recap không còn dựng {extra}');
  assert.ok(viTriNut > 0);
  assert.ok(viTriExtra < viTriNut, 'ô extra bị đẩy xuống dưới nút Hoàn thành');
});

test('MỌI đường dẫn API mà ô này gọi đều là route CÓ THẬT ở backend', () => {
  const duocKhai = new Set(
    [...NGUON_CONTROLLER.matchAll(/@(?:Get|Post)\('([^']+)'\)/g)].map((m) => m[1]),
  );
  assert.ok(duocKhai.size >= 10, 'phép quét controller không thấy route nào');

  const goiDi = [...NGUON_O.matchAll(/`\/api\/([^`]+)`/g)].map((m) =>
    m[1].replace(/\$\{[^}]+\}/g, ':id'),
  );
  assert.ok(goiDi.length >= 3, `ô đề ôn không còn gọi API nào: ${goiDi.join()}`);
  for (const p of goiDi) {
    assert.ok(duocKhai.has(p), `route không tồn tại ở backend: ${p}`);
  }
  assert.ok(goiDi.some((p) => p.endsWith('/quiz/status')));
  assert.ok(goiDi.some((p) => p.endsWith('/quiz/generate-review')));
  assert.ok(goiDi.some((p) => p.endsWith('/submit')));
});

test('ô đề ôn CHỈ được mount từ cây bài học, không từ trang công khai', () => {
  const goc = new URL('../../src/', import.meta.url);
  const ra = [];
  const di = (thuMuc) => {
    for (const e of readdirSync(new URL(thuMuc, goc), { withFileTypes: true })) {
      const duong = `${thuMuc}${e.name}`;
      if (e.isDirectory()) di(`${duong}/`);
      else if (/\.tsx?$/.test(e.name) && duong !== 'components/python-studio/ReviewQuiz.tsx') {
        if (/from '[^']*ReviewQuiz'/.test(readFileSync(new URL(duong, goc), 'utf8'))) ra.push(duong);
      }
    }
  };
  di('');
  assert.deepEqual(ra, ['components/python-studio/screens/RecapScreen.tsx']);
});

const boChuThich = (s) =>
  s
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((d) => !d.trimStart().startsWith('//'))
    .join('\n');

test('trang công khai KHÔNG tự gọi API, và không mount đề ôn', () => {
  for (const f of ['src/app/page.tsx', 'src/app/bookshelf/page.tsx', 'src/app/bookshelf/[courseSlug]/page.tsx']) {
    const s = boChuThich(doc(`../../${f}`));
    assert.doesNotMatch(s, /apiFetch|ReviewQuiz|quiz\/generate|quiz\/status/, f);
  }
});

test('trang công khai CHỈ gọi API khi máy đã có phiên — bot không chạm API', () => {
  assert.doesNotMatch(boChuThich(doc('../../src/components/goc-hoc/StudyRoom.tsx')), /apiFetch/,
    'StudyRoom tự gọi apiFetch — nó không đi qua phép chặn phiên của so-nguoi-hoc.ts.');
  const room = boChuThich(doc('../../src/lib/so-nguoi-hoc.ts'));
  const goi = [...room.matchAll(/apiFetch\(/g)].map((m) => m.index);
  const thanDoc = room.indexOf('async function doc<');
  const hetDoc = room.indexOf('\n}', thanDoc);
  assert.ok(thanDoc >= 0, 'so-nguoi-hoc.ts không còn helper `doc` — đổi cấu trúc thì sửa ca này.');
  assert.ok(goi.length > 0 && goi.every((i) => i > thanDoc && i < hetDoc),
    'Có lời gọi apiFetch( nằm NGOÀI helper `doc` của so-nguoi-hoc.ts — nó không đi qua phép chặn phiên.');
  const laySo = room.indexOf('async function laySo(');
  const chan = room.indexOf('if (!hasStoredSession(session)) return', laySo);
  assert.ok(laySo >= 0 && chan > laySo, '`laySo` không còn trả sớm khi chưa có phiên.');
  const goiDoc = [...room.matchAll(/\bdoc<[^>]*>\(|\bdoc\(/g)].map((m) => m.index)
    .filter((i) => i !== thanDoc + 'async function '.length);
  assert.ok(goiDoc.length > 0 && goiDoc.every((i) => i > chan),
    'Có lời gọi doc(...) đứng TRƯỚC phép chặn phiên trong so-nguoi-hoc.ts.');

});

function khoGia(ban = {}) {
  const o = { ...ban };
  return {
    o,
    getItem: (k) => (k in o ? o[k] : null),
    setItem: (k, v) => {
      o[k] = String(v);
    },
    removeItem: (k) => {
      delete o[k];
    },
  };
}

const DE_MAU = {
  ok: true,
  quiz_id: 77,
  status: 'generated',
  questions: [
    { index: 0, question: 'Câu A?', options: ['a', 'b', 'c'] },
    { index: 1, question: 'Câu B?', options: ['x', 'y'] },
  ],
};

test('khoá lưu gắn với KHOÁ HỌC, không với BÀI', () => {
  assert.equal(khoaLuuDe('python_advanced'), khoaLuuDe('python_advanced'));
  assert.notEqual(khoaLuuDe('python_advanced'), khoaLuuDe('python'));
  assert.doesNotMatch(khoaLuuDe('python_advanced'), /lesson|bai|:\d+$/);
  assert.doesNotMatch(doc('../../src/lib/studio-lesson.ts'), /quizId|quiz_id/);
  assert.doesNotMatch(
    doc('../../src/components/python-studio/useLessonDraft.ts'),
    /quizId|quiz_id/,
  );
});

test('ghi rồi đọc lại: giữ id, mốc phát đề và các phương án đã chọn', () => {
  const kho = khoGia();
  const luc = 1_700_000_000_000;
  ghiDeDangLam('python_advanced', { quizId: 77, luc, chon: [2, null] }, kho);
  assert.deepEqual(docDeDangLam('python_advanced', luc + 1000, kho), {
    quizId: 77,
    luc,
    chon: [2, null],
  });
  assert.equal(docDeDangLam('python', luc + 1000, kho), null);
});

test('bỏ dở quá 7 ngày → bỏ đề, và XOÁ bản lưu', () => {
  const kho = khoGia();
  const luc = 1_700_000_000_000;
  ghiDeDangLam('python_advanced', { quizId: 77, luc, chon: [] }, kho);

  assert.ok(docDeDangLam('python_advanced', luc + 3 * 24 * 3600_000, kho));
  assert.equal(docDeDangLam('python_advanced', luc + HAN_GIU_DE_MS + 1, kho), null);
  assert.deepEqual(Object.keys(kho.o), []);
});

test('hạn giữ đề là 7 ngày', () => {
  assert.equal(HAN_GIU_DE_MS, 7 * 24 * 60 * 60 * 1000);
});

test('bản ghi không nói được TUỔI của nó thì không được giữ', () => {
  for (const xau of [
    { quizId: 77 },
    { quizId: 77, luc: 'hôm qua' },
    { quizId: 0, luc: 1 },
    { quizId: -3, luc: 1 },
    { luc: 1 },
    'không phải JSON',
    '[]',
  ]) {
    const kho = khoGia({
      [khoaLuuDe('python_advanced')]: typeof xau === 'string' ? xau : JSON.stringify(xau),
    });
    assert.equal(docDeDangLam('python_advanced', 2, kho), null, JSON.stringify(xau));
  }
  const kho = khoGia();
  ghiDeDangLam('python_advanced', { quizId: 77, luc: 5000, chon: [] }, kho);
  assert.equal(docDeDangLam('python_advanced', 4000, kho), null);
});

test('kho bị chặn / không có kho: không ném, chỉ là không nhớ gì', () => {
  const nem = {
    getItem: () => {
      throw new Error('SecurityError');
    },
    setItem: () => {
      throw new Error('QuotaExceeded');
    },
    removeItem: () => {
      throw new Error('SecurityError');
    },
  };
  assert.equal(docDeDangLam('python_advanced', 1, nem), null);
  assert.doesNotThrow(() => ghiDeDangLam('python_advanced', { quizId: 1, luc: 1, chon: [] }, nem));
  assert.doesNotThrow(() => xoaDeDangLam('python_advanced', nem));
  assert.equal(docDeDangLam('python_advanced', 1, null), null);
  assert.doesNotThrow(() => ghiDeDangLam('python_advanced', { quizId: 1, luc: 1, chon: [] }, null));
});

test('đề CHƯA nộp nạp về đúng hình dạng mà `docDe` đọc được', () => {
  const kp = docDeKhoiPhuc(DE_MAU);
  assert.equal(kp?.loai, 'dangLam');
  assert.deepEqual(kp.de, docDe(DE_MAU));
  assert.equal(kp.de.quizId, 77);
  assert.equal(kp.de.cauHoi.length, 2);
  assert.doesNotMatch(JSON.stringify(kp), /correct|explanation/);
});

test('đề ĐÃ NỘP không bao giờ trở lại thành "đang làm"', () => {
  const kp = docDeKhoiPhuc({
    ok: true,
    quiz_id: 77,
    status: 'submitted',
    score: 4,
    total: 5,
    detail: [],
  });
  assert.deepEqual(kp, { loai: 'daNop', diem: 4, tong: 5 });

  const caHai = docDeKhoiPhuc({ ...DE_MAU, status: 'submitted', score: 1, total: 2 });
  assert.equal(caHai?.loai, 'daNop');

  assert.equal(docDeKhoiPhuc({ quiz_id: 77, status: 'submitted' }), null);
  assert.equal(docDeKhoiPhuc(null), null);
  assert.equal(docDeKhoiPhuc({ ok: true, quiz_id: 77, status: 'generated' }), null);
});

test('phương án đã lưu được KẸP theo số phương án của từng câu', () => {
  const de = docDe(DE_MAU);
  const chon = apDungChon(de, [2, 5]);
  assert.deepEqual(chon, [2, null]);
  assert.equal(daChonHet(chon, de.cauHoi.length), false);

  assert.equal(apDungChon(de, [0]).length, 2);
  assert.equal(apDungChon(de, [0, 1, 1, 1]).length, 2);
  assert.deepEqual(apDungChon(de, ['1', null, 3]), [null, null]);
  assert.deepEqual(apDungChon(de, 'hỏng'), [null, null]);
  assert.deepEqual(apDungChon(de, [-1, 1]), [null, 1]);
});

test('ô đề ôn THỰC SỰ gọi `GET quizzes/:id` và xoá bản lưu sau khi nộp', () => {
  assert.match(NGUON_O, /`\/api\/quizzes\/\$\{luu\.quizId\}`/);
  assert.match(NGUON_O, /docDeDangLam\(courseId\)/);
  assert.match(NGUON_O, /Promise\.all\(\[/);
  const viTriNop = NGUON_O.indexOf('/submit`');
  const viTriXoa = NGUON_O.indexOf('xoaDeDangLam(courseId);', viTriNop);
  assert.ok(viTriNop > 0 && viTriXoa > viTriNop, 'nộp xong không xoá bản lưu');
});

test('CẢ VÒNG: phát đề → chọn → tải lại → đúng đề, đúng phương án → nộp xong thì hết', () => {
  const kho = khoGia();
  const luc = 1_700_000_000_000;

  const de = docDe(DE_MAU);
  ghiDeDangLam('python_advanced', { quizId: de.quizId, luc, chon: [null, null] }, kho);
  ghiDeDangLam('python_advanced', { quizId: de.quizId, luc, chon: [2, null] }, kho);

  const luu = docDeDangLam('python_advanced', luc + 60_000, kho);
  assert.equal(luu.quizId, 77);
  const kp = docDeKhoiPhuc({ ...DE_MAU, quiz_id: luu.quizId });
  assert.equal(kp.loai, 'dangLam');
  const chon = apDungChon(kp.de, luu.chon);
  assert.deepEqual(chon, [2, null]);
  assert.equal(daChonHet(chon, kp.de.cauHoi.length), false);

  chon[1] = 0;
  assert.equal(daChonHet(chon, kp.de.cauHoi.length), true);
  assert.deepEqual(goiDapAn(chon, kp.de.cauHoi.length), [2, 0]);
  xoaDeDangLam('python_advanced', kho);

  assert.equal(docDeDangLam('python_advanced', luc + 120_000, kho), null);
  assert.deepEqual(Object.keys(kho.o), []);
});

test('đề khôi phục giữ NGUYÊN mốc tuổi, không tự gia hạn', () => {
  assert.match(NGUON_O, /setLucPhat\(luu\.luc\)/);
  assert.match(NGUON_O, /ghiDeDangLam\(courseId, \{ quizId: de\.quizId, luc: lucPhat, chon \}\)/);
  assert.equal((NGUON_O.match(/setLucPhat\(/g) ?? []).length, 2);
  assert.equal((NGUON_O.match(/setLucPhat\(Date\.now\(\)\)/g) ?? []).length, 1);
});
