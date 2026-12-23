import { BadRequestException, ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  SO_CAU_CUP_TOI_THIEU,
  nhanCup,
  phanTuNhanCup,
  xetCup,
  type LuotCup,
} from './cup';
import {
  cacPhanCua,
  nhanKiemTraPhan,
  phanCua,
  phanTuNhan,
} from './module-test';
import { khoCupCua, khoKiemTraPhanCua } from './post-test';
import KHO_CUP from './cup-bank.json';
import { QuizzesService } from './quizzes.service';

/**
 * CÚP KỸ NĂNG. Một cúp chỉ có nghĩa khi không có đường tắt, nên phần lớn ca dưới đây là các đường tắt: học thuộc đáp án
 * vừa hiện, nộp hai đề phát cùng lúc, bấm lấy đề tới khi gặp đề dễ, làm lần hai ngay hôm sau.
 *
 * Phần cuối chạy QuizzesService thật trên một bảng `quizzes` trong bộ nhớ, đi từ lần 1 tới lúc cúp lên vàng bằng đúng các hàm
 * mà route gọi.
 */

const gio = (ngay: string, luc = '20:00') =>
  new Date(`2026-12-${ngay}T${luc}:00+07:00`);
const nop = (score: number, ngay: string, luc?: string, total = 10) => ({
  score,
  total,
  submittedAt: gio(ngay, luc),
});
/** Lượt đề lên vàng: phát lúc 07:00 cùng ngày, trừ khi ca nói khác. */
const nopCup = (
  score: number,
  ngay: string,
  issuedAt = gio(ngay, '07:00'),
  total = 10,
): LuotCup => ({ ...nop(score, ngay, '08:00', total), issuedAt });

describe('xetCup: luật hai lần', () => {
  it('chưa đạt lần 1 thì chưa có gì, kể cả đã nộp nhiều lần', () => {
    expect(xetCup([], [], 18, gio('20'))).toMatchObject({
      state: 'none',
      first: null,
      question_count: 10,
      pass_mark: 8,
    });
    const r = xetCup([nop(7, '01'), nop(7, '02')], [], 18, gio('20'));
    expect(r).toMatchObject({ state: 'none', first: null });
  });

  it('đạt lần 1 thì hẹn đúng 7 ngày sau, tính theo ngày Việt Nam', () => {
    const lan1 = [nop(9, '10', '23:30')];
    expect(xetCup(lan1, [], 18, gio('16', '23:59'))).toMatchObject({
      state: 'waiting',
      opens_on: '2026-12-17',
      first: { score: 9, total: 10, on: '2026-12-10' },
    });
    // 00:10 giờ Việt Nam ngày 17 vẫn là ngày 16 theo UTC: tính theo UTC thì cổng mở trễ 7 tiếng.
    expect(xetCup(lan1, [], 18, gio('17', '00:10'))).toMatchObject({
      state: 'open',
      opens_on: null,
    });
  });

  it('mốc 7 ngày tính từ lần đạt ĐẦU TIÊN: đạt lại lần nữa không đẩy hẹn ra xa', () => {
    const lan1 = [nop(10, '12'), nop(3, '01'), nop(8, '05')];
    expect(xetCup(lan1, [], 18, gio('12'))).toMatchObject({
      state: 'open',
      first: { score: 8, on: '2026-12-05' },
    });
  });

  it('cúp lên vàng khi lần 2 đạt, và ở lại dù sau đó làm gì', () => {
    const r = xetCup(
      [nop(8, '01')],
      [nopCup(9, '08'), nopCup(1, '20')],
      18,
      gio('25'),
    );
    expect(r).toMatchObject({
      state: 'earned',
      first: { on: '2026-12-01' },
      second: { score: 9, total: 10, on: '2026-12-08' },
    });
  });

  it('lần 2 trượt, hay đạt mà chưa đủ 7 ngày, thì chưa lên vàng', () => {
    const lan1 = [nop(8, '01')];
    expect(xetCup(lan1, [nopCup(7, '08')], 18, gio('08')).state).toBe(
      'waiting',
    );
    expect(xetCup(lan1, [nopCup(10, '07')], 32, gio('08')).state).toBe('open');
  });

  it('đề lần 2 bị cắt cụt không lên vàng dù đúng hết', () => {
    const it7 = nopCup(7, '08', undefined, SO_CAU_CUP_TOI_THIEU - 1);
    expect(xetCup([nop(8, '01')], [it7], 32, gio('09')).state).toBe('open');
  });

  it('hai đề phát cùng lúc: đề nộp sau không được tính, vì đáp án của câu trùng đã lộ ở đề nộp trước', () => {
    const lan1 = [nop(8, '01')];
    const truot = nopCup(2, '08');
    // Phát trước khi nộp đề kia, để dành tới hôm sau mới nộp.
    const deDanh = nopCup(10, '09', gio('08', '07:01'));
    expect(xetCup(lan1, [truot, deDanh], 32, gio('10')).state).not.toBe(
      'earned',
    );
    // Đối chứng: phát sau lượt nộp trước thì tính.
    const tuTe = nopCup(10, '09');
    expect(xetCup(lan1, [truot, tuTe], 32, gio('10')).state).toBe('earned');
  });
});

describe('xetCup: hẹn lại sau khi trượt', () => {
  const lan1 = [nop(8, '01')];

  it('còn đủ câu mới thì hôm sau làm lại được, đề có thể ngắn hơn', () => {
    expect(
      xetCup(lan1, [nopCup(5, '10')], 18, gio('10', '21:00')),
    ).toMatchObject({
      state: 'waiting',
      opens_on: '2026-12-11',
      question_count: 8,
      pass_mark: 7,
    });
    expect(xetCup(lan1, [nopCup(5, '10')], 18, gio('11')).state).toBe('open');
  });

  it('hết câu mới thì chờ tới khi câu cũ qua 7 ngày', () => {
    // Phần 12 bài: đề 10 câu xong chỉ còn 2 câu chưa lộ.
    expect(xetCup(lan1, [nopCup(5, '10')], 12, gio('11'))).toMatchObject({
      state: 'waiting',
      opens_on: '2026-12-17',
      question_count: 10,
    });
  });

  it('phần không đủ câu thì nói thẳng là chưa có cúp', () => {
    expect(xetCup(lan1, [], SO_CAU_CUP_TOI_THIEU - 1, gio('20'))).toMatchObject(
      {
        state: 'unavailable',
        question_count: 0,
      },
    );
  });
});

describe('nhãn kind', () => {
  it('đề lên vàng không bị đọc nhầm thành bài kiểm tra cuối phần, và ngược lại', () => {
    expect(phanTuNhanCup(nhanCup('py-nen'))).toBe('py-nen');
    expect(phanTuNhan(nhanCup('py-nen'))).toBeNull();
    expect(phanTuNhanCup(nhanKiemTraPhan('py-nen'))).toBeNull();
    expect(phanTuNhanCup(null)).toBeNull();
  });
});

// ---------- Service thật trên một bảng trong bộ nhớ ----------

type Cau = {
  question: string;
  correct: number;
  options: string[];
  lessonCode?: string;
};
type De = {
  id: number;
  userId: number;
  courseId: string;
  kind?: string;
  status: string;
  createdAt: Date;
  questionsJson: Cau[];
  reviewQuizResults: Array<{ score: number; total: number; submittedAt: Date }>;
};
type Loc = {
  id?: number;
  userId?: number;
  status?: string;
  kind?: string | { startsWith: string };
  OR?: Loc[];
};

function maySach() {
  const bang: De[] = [];
  const hop = (d: De, w: Loc): boolean =>
    (w.id === undefined || d.id === w.id) &&
    (w.userId === undefined || d.userId === w.userId) &&
    (w.status === undefined || d.status === w.status) &&
    (w.kind === undefined ||
      (typeof w.kind === 'string'
        ? d.kind === w.kind
        : (d.kind ?? '').startsWith(w.kind.startsWith))) &&
    (!w.OR || w.OR.some((x) => hop(d, x)));
  const tim = (w: Loc) => bang.filter((d) => hop(d, w));

  const prisma = {
    quiz: {
      findMany: ({ where }: { where: Loc }) =>
        Promise.resolve(tim(where).sort((a, b) => b.id - a.id)),
      findUnique: ({ where }: { where: Loc }) =>
        Promise.resolve(tim(where)[0] ?? null),
      create: ({ data }: { data: Partial<De> }) => {
        const de = {
          ...data,
          id: bang.length + 1,
          createdAt: new Date(),
          reviewQuizResults: [],
        } as unknown as De;
        bang.push(de);
        return Promise.resolve(de);
      },
      updateMany: ({ where }: { where: Loc }) => {
        const ds = tim(where);
        ds.forEach((d) => (d.status = 'submitted'));
        return Promise.resolve({ count: ds.length });
      },
    },
    reviewQuizResult: {
      create: ({
        data,
      }: {
        data: { quizId: number; score: number; total: number };
      }) => {
        bang[data.quizId - 1].reviewQuizResults.push({
          score: data.score,
          total: data.total,
          submittedAt: new Date(),
        });
        return Promise.resolve({});
      },
    },
    lesson: {
      findMany: ({ where }: { where: { lessonCode: { in: string[] } } }) =>
        Promise.resolve(
          where.lessonCode.in.map((lessonCode, i) => ({
            id: i + 1,
            courseId: 'python_advanced',
            lessonCode,
          })),
        ),
    },
    $transaction: (f: (tx: unknown) => Promise<unknown>) => f(prisma),
  };
  const sv = new QuizzesService(
    prisma as unknown as PrismaService,
    { get: () => 7 } as unknown as ConfigService,
  );

  const KHOA = 'python_advanced';
  return {
    bang,
    sv,
    phat: (phan: string, user = 1) => sv.generateCupCheck(user, KHOA, phan),
    phatLan1: (phan: string, user = 1) =>
      sv.generateModuleTest(user, KHOA, phan),
    /** Nộp với đúng `dung` câu đúng. */
    nop: (id: number, dung: number, user = 1) =>
      sv.submitQuiz(
        user,
        id,
        bang[id - 1].questionsJson.map((q, i) =>
          i < dung ? q.correct : (q.correct + 1) % q.options.length,
        ),
      ),
    cup: async (phan: string, user = 1) =>
      (await sv.getModuleTests(user, KHOA)).units.find((u) => u.unit === phan)!
        .cup,
    baiCua: (id: number) => bang[id - 1].questionsJson.map((q) => q.lessonCode),
    cauCua: (id: number) => bang[id - 1].questionsJson.map((q) => q.question),
  };
}

describe('từ lần 1 tới cúp vàng, qua service thật', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: gio('01') });
  });
  afterEach(() => {
    jest.useRealTimers();
  });
  const sang = (ngay: string) => jest.setSystemTime(gio(ngay, '09:00'));

  /** Đạt lần 1 ngày 01/12. */
  async function daDatLan1(phan: string) {
    const m = maySach();
    const { quiz_id } = await m.phatLan1(phan);
    await m.nop(quiz_id, 9);
    return { m, lan1: quiz_id };
  }

  it('đi hết đường: đạt lần 1, bị chặn tới ngày 08, làm câu khác hẳn, lên vàng; người khác không được hưởng', async () => {
    const { m, lan1 } = await daDatLan1('py-numpy');
    sang('07');
    await expect(m.phat('py-numpy')).rejects.toThrow('08/12/2026');

    sang('08');
    const de = await m.phat('py-numpy');
    expect(de).toMatchObject({ unit: 'py-numpy', pass_mark: 8 });
    // Đề rời máy chủ không mang đáp án.
    for (const q of de.questions) {
      expect(Object.keys(q).sort()).toEqual(['index', 'options', 'question']);
    }
    const cu = new Set(m.cauCua(lan1));
    expect(m.cauCua(de.quiz_id).filter((c) => cu.has(c))).toEqual([]);

    // Mã bài chỉ ra khỏi máy chủ SAU khi nộp, để màn nói được nên mở lại bài nào.
    const kq = await m.nop(de.quiz_id, 8);
    const codes = phanCua('python_advanced', 'py-numpy')!.codes;
    for (const c of kq.detail as Array<{ lesson_code?: string }>) {
      expect(codes).toContain(c.lesson_code);
    }
    expect(await m.cup('py-numpy')).toMatchObject({
      state: 'earned',
      first: { score: 9, on: '2026-12-01' },
      second: { score: 8, on: '2026-12-08' },
    });
    expect((await m.cup('py-numpy', 2)).state).toBe('none');
    expect((await m.cup('py-pandas')).state).toBe('none');
    await expect(m.phat('py-numpy')).rejects.toThrow(ConflictException);
  });

  it('đề lên vàng chỉ gồm câu dành cho cúp của đúng phần đó', async () => {
    const { m } = await daDatLan1('py-nen');
    sang('08');
    const { quiz_id } = await m.phat('py-nen');
    const codes = phanCua('python_advanced', 'py-nen')!.codes;
    const cua = (kho: Map<string, unknown[]>) =>
      new Set(
        codes.flatMap((c) =>
          (kho.get(c) ?? []).map((q) => (q as Cau).question),
        ),
      );
    const danhCho = cua(khoCupCua('python_advanced'));
    const lan1 = cua(khoKiemTraPhanCua('python_advanced'));
    for (const c of m.cauCua(quiz_id)) {
      expect(danhCho.has(c)).toBe(true);
      expect(lan1.has(c)).toBe(false);
    }
  });

  it('bấm lấy đề bao nhiêu lần cũng ra đúng một đề, tới khi nộp', async () => {
    const { m } = await daDatLan1('py-pandas');
    sang('08');
    const a = await m.phat('py-pandas');
    const b = await m.phat('py-pandas');
    expect(b).toEqual(a);
    expect(m.bang.filter((d) => d.kind === nhanCup('py-pandas'))).toHaveLength(
      1,
    );
  });

  it('trượt thì hôm sau làm lại, và không gặp lại câu vừa lộ đáp án', async () => {
    const { m } = await daDatLan1('py-nen');
    sang('08');
    const a = await m.phat('py-nen');
    await m.nop(a.quiz_id, 4);
    await expect(m.phat('py-nen')).rejects.toThrow('09/12/2026');

    sang('09');
    const b = await m.phat('py-nen');
    const lo = new Set(m.baiCua(a.quiz_id));
    expect(m.baiCua(b.quiz_id).filter((c) => lo.has(c))).toEqual([]);
    // Màn hình hứa bao nhiêu câu thì đề có bấy nhiêu (18 bài, đã lộ 10).
    expect(b.questions).toHaveLength(8);
    await m.nop(b.quiz_id, 7);
    expect((await m.cup('py-nen')).state).toBe('earned');
  });

  it('gặp lại một bài thì luôn là bản khác, tới khi hết 8 bản thì lấy bản gặp lâu nhất', async () => {
    const { m } = await daDatLan1('py-he-dieu-hanh');
    const batDau = gio('08', '09:00').getTime();
    const lich = new Map<string, string[]>();
    for (let tuan = 0; tuan < 12; tuan++) {
      jest.setSystemTime(batDau + tuan * 7 * 86_400_000);
      const { quiz_id } = await m.phat('py-he-dieu-hanh');
      for (const q of m.bang[quiz_id - 1].questionsJson) {
        lich.set(q.lessonCode!, [
          ...(lich.get(q.lessonCode!) ?? []),
          q.question,
        ]);
      }
      await m.nop(quiz_id, 0);
    }
    for (const cau of lich.values()) {
      expect(new Set(cau.slice(0, 8)).size).toBe(Math.min(8, cau.length));
      cau.slice(8).forEach((c, i) => expect(c).toBe(cau[i]));
    }
    expect(
      Math.max(...[...lich.values()].map((c) => c.length)),
    ).toBeGreaterThan(8);
  });

  it('người không đọc mã, chỉ dùng đáp án đã hiện: trong 30 ngày lên vàng không quá 5% số lần, ở mọi phần có cúp vàng', async () => {
    const LAN = 25;
    const phans = cacPhanCua('python_advanced')
      .map((p) => p.id)
      .filter((p) => p !== 'py-thuc-hanh');
    expect(phans).toHaveLength(8);
    /** Số chữ của `o` trùng chỗ với các đáp án cũ của bài đó. Chép y nguyên là trường hợp trùng nhiều nhất. */
    const giong = (o: string, cu: string[]) =>
      cu.reduce(
        (s, x) =>
          s + o.split(/\s+/).filter((c, i) => c === x.split(/\s+/)[i]).length,
        0,
      );
    const lenVang = new Map<string, number>();
    let nopDe = 0;
    for (const phan of phans) {
      for (let lan = 0; lan < LAN; lan++) {
        jest.setSystemTime(gio('01'));
        const { m } = await daDatLan1(phan);
        const nho = new Map<string, string[]>();
        for (let ngay = 7; ngay <= 30; ngay++) {
          jest.setSystemTime(gio('01').getTime() + ngay * 86_400_000);
          if ((await m.cup(phan)).state !== 'open') continue;
          const { quiz_id } = await m.phat(phan);
          const cau = m.bang[quiz_id - 1].questionsJson;
          await m.sv.submitQuiz(
            1,
            quiz_id,
            cau.map((q) => {
              const cu = nho.get(q.lessonCode!) ?? [];
              const diem = q.options.map(
                (o) => giong(o, cu) + Math.random() / 2,
              );
              return diem.indexOf(Math.max(...diem));
            }),
          );
          nopDe += 1;
          for (const q of cau) {
            const cu = nho.get(q.lessonCode!) ?? [];
            nho.set(q.lessonCode!, [...cu, q.options[q.correct]]);
          }
        }
        if ((await m.cup(phan)).state === 'earned') {
          lenVang.set(phan, (lenVang.get(phan) ?? 0) + 1);
        }
      }
    }
    // Đối chứng: người này có làm bài thật, không phải bị cổng chặn hết.
    expect(nopDe).toBeGreaterThan(phans.length * LAN * 2);
    const tong = [...lenVang.values()].reduce((a, b) => a + b, 0);
    expect(tong / (phans.length * LAN)).toBeLessThanOrEqual(0.05);
    // Không phần nào được là chỗ hở riêng: một phần chép được 200/200 mà gộp tám phần thì vẫn chỉ là 12%.
    for (const [phan, n] of lenVang) {
      expect([phan, n / LAN <= 0.2]).toEqual([phan, true]);
    }
  });

  it('phần nhỏ: qua 7 ngày thì hỏi lại bài cũ bằng bản khác, nhưng bài chưa gặp được lấy trước', async () => {
    const { m } = await daDatLan1('py-tkinter');
    sang('08');
    const a = await m.phat('py-tkinter');
    await m.nop(a.quiz_id, 0);
    sang('14');
    await expect(m.phat('py-tkinter')).rejects.toThrow('15/12/2026');
    sang('15');
    const b = await m.phat('py-tkinter');
    expect(b.questions).toHaveLength(10);
    const lo = new Set(m.baiCua(a.quiz_id));
    expect(m.baiCua(b.quiz_id).filter((c) => !lo.has(c))).toHaveLength(2);
    const cu = new Set(m.cauCua(a.quiz_id));
    expect(m.cauCua(b.quiz_id).filter((c) => cu.has(c))).toEqual([]);
  });

  it('chưa đạt lần 1, phần không có câu, phần lạ: mỗi trường hợp một câu nói riêng, không phát đề', async () => {
    const m = maySach();
    await expect(m.phat('py-nen')).rejects.toThrow('kiểm tra cuối phần trước');
    await expect(m.phat('py-thuc-hanh')).rejects.toThrow(BadRequestException);
    await expect(m.phat('khong-co')).rejects.toThrow('Không có cúp');
    expect(m.bang).toHaveLength(0);
  });

  it('ít nhất 5 phần có cúp vàng để lấy', async () => {
    const { units } = await maySach().sv.getModuleTests(1, 'python_advanced');
    const co = units.filter((u) => u.cup.state !== 'unavailable');
    expect(co.length).toBeGreaterThanOrEqual(5);
  });
});

// ---------- Kho câu nhiều bản ----------

describe('kho câu lên vàng (cup-bank.json)', () => {
  const kho = Object.entries(KHO_CUP.lessons as Record<string, Cau[]>);
  const tatCa = kho.flatMap(([, ds]) => ds);

  it('mỗi bài 8 bản, bản nào cũng có đáp án khác nhau, phương án không trùng nhau', () => {
    for (const [ma, ds] of kho) {
      const dapAn = new Set(ds.map((q) => q.options[q.correct]));
      expect([ma, ds.length, dapAn.size]).toEqual([ma, 8, 8]);
      for (const q of ds) {
        const gon = q.options.map((o) => o.split(/\s+/).join(' '));
        expect(new Set(gon).size).toBe(q.options.length);
        expect(q.options.length).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('phần nào có cúp vàng cũng đủ câu nhiều bản cho một đề 10 câu', () => {
    const coBan = KHO_CUP.lessons as Record<string, Cau[]>;
    for (const { id, codes } of cacPhanCua('python_advanced')) {
      if (id === 'py-thuc-hanh') continue;
      expect([id, codes.filter((c) => coBan[c]).length >= 10]).toEqual([
        id,
        true,
      ]);
    }
  });

  it('không đọc mã thì không đoán được đáp án bằng cách so các phương án với nhau', () => {
    /** Xác suất trúng khi luôn chọn phương án có điểm cao nhất; hoà thì bốc thăm. */
    const trung = (q: Cau, diem: (o: string) => number) => {
      const d = q.options.map(diem);
      const cao = Math.max(...d);
      return d[q.correct] === cao ? 1 / d.filter((x) => x === cao).length : 0;
    };
    const tachTu = (o: string) => o.split(/\s+/);
    const giong = (q: Cau) => (o: string) =>
      q.options
        .filter((x) => x !== o)
        .reduce(
          (s, x) => s + tachTu(o).filter((c, i) => c === tachTu(x)[i]).length,
          0,
        );
    // Phương án sai thường chỉ khác đáp án một chỗ, nên để tự nhiên thì "giống các phương án khác nhất" trúng 64%.
    const lo = tatCa.filter((q) => trung(q, giong(q)) > 0.34);
    expect(lo.map((q) => q.question)).toEqual([]);
    // Nhớ đáp án của các bản trước rồi chọn phương án giống chúng nhất: để tự nhiên thì trúng 42%, có bài 100%.
    const theoDang = kho.flatMap(([ma, ds]) =>
      ds.slice(1).map((q, i) => {
        const cu = ds.slice(0, i + 1).map((x) => tachTu(x.options[x.correct]));
        const nho = trung(q, (o) =>
          cu.reduce(
            (s, x) => s + tachTu(o).filter((c, k) => c === x[k]).length,
            0,
          ),
        );
        return { ma, nho };
      }),
    );
    expect(theoDang.filter((x) => x.nho > 0.5)).toEqual([]);
    expect(
      theoDang.reduce((s, x) => s + x.nho, 0) / theoDang.length,
    ).toBeLessThan(0.35);
    // Ba mẹo còn lại chỉ canh trên cả kho; bấm bừa là 26%.
    for (const diem of [
      (q: Cau) => (o: string) => -giong(q)(o),
      () => (o: string) => o.length,
      () => (o: string) => -o.length,
    ]) {
      const ti =
        tatCa.reduce((s, q) => s + trung(q, diem(q)), 0) / tatCa.length;
      expect(ti).toBeLessThan(0.35);
    }
  });
});
