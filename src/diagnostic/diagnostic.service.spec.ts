/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-return -- Prisma giả trong test (cùng nếp arena.service.spec.ts) */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AN_HAN_MS, DiagnosticService } from './diagnostic.service';

/**
 * Service bài chẩn đoán T-11, chạy trên một DB GIẢ trong bộ nhớ.
 *
 * DB giả giữ đúng HAI ràng buộc mà service dựa vào, và chỉ hai cái đó: UNIQUE (user_id, form, form_version) của
 * `diagnostic_attempts` và UNIQUE (attempt_id, item_id) của `diagnostic_responses`. Mỗi phép gọi nhường lượt
 * (`setImmediate`) trước khi đọc hay ghi, nên `Promise.all` của nhiều request thật sự xen kẽ nhau: một service
 * kiểu "đọc rồi mới ghi" sẽ thua ở các ca song song. Ràng buộc thật được chứng minh riêng trên Postgres 16 bằng
 * chính tệp migration (ghi ở mô tả PR), vì CI không có Postgres.
 *
 * Mọi câu hỏi ở đây là ĐỀ GIẢ. Kho đánh giá thật không nằm trong repo.
 */

const nhuong = () => new Promise<void>((r) => setImmediate(r));

type Hang = Record<string, any>;

function dbGia() {
  const s = {
    users: [
      { id: 1, email: 'a@x.vn', password: 'scrypt:abc', oauthProvider: null },
      { id: 2, email: 'b@x.vn', password: 'scrypt:def', oauthProvider: null },
      {
        id: 9,
        email: 'guest_1@guest.local',
        password: '',
        oauthProvider: null,
      },
    ] as Hang[],
    forms: [
      {
        form: 'A',
        version: 1,
        title: 'Đề giả A',
        minutes: 40,
        rubricVersion: 'rb-test-1',
        active: true,
      },
    ] as Hang[],
    items: [
      {
        id: 11,
        form: 'A',
        formVersion: 1,
        itemKey: 'A01',
        position: 1,
        kind: 'mcq',
        dimension: 'doc_code',
        skill: 'bien',
        difficulty: 1,
        rubricVersion: 'rb-test-1',
        prompt: { question: 'x = 3, in ra gì?', options: ['3', 'x', 'Lỗi'] },
        answer: { correct: 0 },
      },
      {
        id: 12,
        form: 'A',
        formVersion: 1,
        itemKey: 'A02',
        position: 2,
        kind: 'trace',
        dimension: 'doc_code',
        skill: 'vong-lap',
        difficulty: 2,
        rubricVersion: 'rb-test-1',
        prompt: {
          question: 'In ra gì?',
          code: 'for i in range(2):\n    print(i)',
        },
        answer: { accept: ['BI_MAT_0\nBI_MAT_1'] },
      },
      {
        id: 13,
        form: 'A',
        formVersion: 1,
        itemKey: 'A03',
        position: 3,
        kind: 'parsons',
        dimension: 'giai_quyet',
        skill: 'tong',
        difficulty: 2,
        rubricVersion: 'rb-test-1',
        prompt: {
          question: 'Xếp lại',
          lines: [
            { id: 'z', text: 'print(t)' },
            { id: 'y', text: 't = 0' },
            { id: 'x', text: 'for v in vs: t += v' },
          ],
        },
        answer: { order: ['y', 'x', 'z'] },
      },
    ] as Hang[],
    attempts: [] as Hang[],
    responses: [] as Hang[],
  };
  let seq = 100;
  const ghiLoi: { responsesCreateMany?: Error } = {};

  const chon = (h: Hang, select?: Record<string, boolean>) =>
    select
      ? Object.fromEntries(Object.keys(select).map((k) => [k, h[k]]))
      : { ...h };
  const khop = (h: Hang, where: Hang) =>
    Object.entries(where).every(([k, v]) => h[k] === v);
  const p2002 = () =>
    Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });

  const client: any = {
    user: {
      findUnique: async ({ where }: any) => (
        await nhuong(),
        s.users.find((u) => u.id === where.id) ?? null
      ),
    },
    diagnosticForm: {
      findFirst: async ({ where }: any) => (
        await nhuong(),
        s.forms.find((f) => khop(f, where)) ?? null
      ),
    },
    diagnosticItem: {
      findMany: async ({ where }: any) => {
        await nhuong();
        return s.items
          .filter((i) => khop(i, where))
          .sort((a, b) => a.position - b.position)
          .map((i) => structuredClone(i));
      },
    },
    diagnosticAttempt: {
      createMany: async ({ data, skipDuplicates }: any) => {
        await nhuong();
        let count = 0;
        for (const d of data) {
          const trung = s.attempts.some(
            (a) =>
              a.userId === d.userId &&
              a.form === d.form &&
              a.formVersion === d.formVersion,
          );
          if (trung) {
            if (!skipDuplicates) throw p2002();
            continue;
          }
          s.attempts.push({
            id: ++seq,
            status: 'started',
            submittedAt: null,
            late: false,
            result: null,
            ...d,
          });
          count++;
        }
        return { count };
      },
      findUnique: async ({ where, select }: any) => {
        await nhuong();
        const k = where.userId_form_formVersion;
        const a = s.attempts.find((x) => khop(x, k));
        return a ? chon(a, select) : null;
      },
      findFirst: async ({ where }: any) => {
        await nhuong();
        const a = s.attempts.find((x) => khop(x, where));
        return a ? structuredClone(a) : null;
      },
      updateMany: async ({ where, data }: any) => {
        await nhuong();
        const hs = s.attempts.filter((x) => khop(x, where));
        for (const h of hs) Object.assign(h, structuredClone(data));
        return { count: hs.length };
      },
    },
    diagnosticResponse: {
      createMany: async ({ data }: any) => {
        await nhuong();
        if (ghiLoi.responsesCreateMany) throw ghiLoi.responsesCreateMany;
        for (const d of data) {
          if (
            s.responses.some(
              (r) => r.attemptId === d.attemptId && r.itemId === d.itemId,
            )
          )
            throw p2002();
          s.responses.push({ id: ++seq, ...d });
        }
        return { count: data.length };
      },
    },
    // Transaction: chạy fn, ném thì trả lại trạng thái trước đó (rollback).
    $transaction: async (fn: (tx: any) => Promise<unknown>) => {
      const truoc = structuredClone({
        attempts: s.attempts,
        responses: s.responses,
      });
      try {
        return await fn(client);
      } catch (e) {
        s.attempts.splice(0, s.attempts.length, ...truoc.attempts);
        s.responses.splice(0, s.responses.length, ...truoc.responses);
        throw e;
      }
    },
  };
  return { s, client, ghiLoi };
}

function dung(batCo = true) {
  const db = dbGia();
  const config = {
    get: (k: string) => (k === 'DIAGNOSTIC_ENABLED' ? batCo : undefined),
  };
  const svc = new DiagnosticService(
    db.client,
    config as unknown as ConfigService,
  );
  return { svc, ...db };
}

/**
 * Chuỗi chỉ có trong ĐÁP ÁN của đề giả. Thấy nó trong phản hồi là lộ đáp án. Không đưa `"correct"` vào đây:
 * bảng kết quả theo chiều có trường đếm tên `correct`; đáp án mcq được canh riêng trên danh sách câu.
 */
const DAU_DAP_AN = /BI_MAT_|"accept"|"order"|"answer"/;

describe('DiagnosticService (T-11)', () => {
  it('cờ tắt: cả bốn route trả 404 và không đụng DB', async () => {
    const { svc, s } = dung(false);
    await expect(svc.xemDe(1, 'A')).rejects.toBeInstanceOf(NotFoundException);
    await expect(svc.moLuot(1, 'A')).rejects.toBeInstanceOf(NotFoundException);
    await expect(svc.nop(1, 1, {})).rejects.toBeInstanceOf(NotFoundException);
    await expect(svc.ketQua(1, 1)).rejects.toBeInstanceOf(NotFoundException);
    expect(s.attempts).toHaveLength(0);
  });

  it('khách và người không tồn tại bị từ chối (403), không mở lượt nào', async () => {
    const { svc, s } = dung();
    await expect(svc.moLuot(9, 'A')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(svc.moLuot(404, 'A')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(svc.xemDe(9, 'A')).rejects.toBeInstanceOf(ForbiddenException);
    expect(s.attempts).toHaveLength(0);
  });

  it('mã đề lạ hay đề không mở → 404', async () => {
    const { svc } = dung();
    await expect(svc.moLuot(1, '../etc')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(svc.moLuot(1, 'B')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('đề phát ra không mang đáp án; xemDe kê chiều đo và chiều chưa đo', async () => {
    const { svc } = dung();
    const de = await svc.xemDe(1, 'A');
    expect(de.measured.map((m) => m.dimension)).toEqual([
      'doc_code',
      'giai_quyet',
    ]);
    expect(de.notMeasured.map((m) => m.dimension)).toEqual([
      'viet_code',
      'debug',
      'chuyen_giao',
    ]);
    expect(de.nature).toBe('tham_khao');

    const mo = await svc.moLuot(1, 'A');
    expect(mo.items.map((i) => i.itemKey)).toEqual(['A01', 'A02', 'A03']);
    expect(JSON.stringify(mo)).not.toMatch(DAU_DAP_AN);
    expect(JSON.stringify(mo.items)).not.toMatch(/"correct"/);
    expect(
      mo.items.every(
        (i) =>
          Object.keys(i).sort().join() ===
          'dimension,dimensionLabel,itemKey,kind,prompt',
      ),
    ).toBe(true);
    expect(mo.attempt.supervision).toBe('unsupervised');
  });

  it('mở lại tuần tự trả CÙNG lượt và không gia hạn', async () => {
    const { svc, s } = dung();
    const a = await svc.moLuot(1, 'A');
    const b = await svc.moLuot(1, 'A');
    expect(b.attempt.id).toBe(a.attempt.id);
    expect(b.attempt.deadlineAt).toEqual(a.attempt.deadlineAt);
    expect(s.attempts).toHaveLength(1);
  });

  it('10 lần mở SONG SONG chỉ để lại một lượt, và cả 10 nhận cùng id', async () => {
    const { svc, s } = dung();
    const kq = await Promise.all(
      Array.from({ length: 10 }, () => svc.moLuot(1, 'A')),
    );
    expect(new Set(kq.map((k) => k.attempt.id)).size).toBe(1);
    expect(s.attempts).toHaveLength(1);
  });

  it('nộp: chấm ở máy chủ, lưu từng câu với trạng thái, bỏ qua được ghi là bỏ qua', async () => {
    const { svc, s } = dung();
    const { attempt } = await svc.moLuot(1, 'A');
    const r = await svc.nop(1, attempt.id, { A01: 0, A03: ['y', 'z', 'x'] });
    expect(r.status).toBe('submitted');
    expect(r.late).toBe(false);
    expect(r.result.items).toEqual([
      { itemKey: 'A01', dimension: 'doc_code', outcome: 'correct' },
      { itemKey: 'A02', dimension: 'doc_code', outcome: 'skipped' },
      { itemKey: 'A03', dimension: 'giai_quyet', outcome: 'partial' },
    ]);
    expect(
      s.responses.map((x) => [x.itemId, x.outcome, x.scoreNum, x.scoreDen]),
    ).toEqual([
      [11, 'correct', 1, 1],
      [12, 'skipped', 0, 1],
      [13, 'partial', 1, 3],
    ]);
    expect(
      s.responses.every(
        (x) => x.rubricVersion === 'rb-test-1' && x.userId === 1,
      ),
    ).toBe(true);
    expect(JSON.stringify(r)).not.toMatch(DAU_DAP_AN);
  });

  it('5 lần nộp SONG SONG với câu trả lời khác nhau: chấm đúng một lần, không nhân đôi câu trả lời', async () => {
    const { svc, s } = dung();
    const { attempt } = await svc.moLuot(1, 'A');
    const kq = await Promise.all(
      [0, 1, 2, 0, 1].map((chon) => svc.nop(1, attempt.id, { A01: chon })),
    );
    expect(s.responses).toHaveLength(3);
    const outcome = kq.map((k) => k.result.items[0].outcome);
    expect(new Set(outcome).size).toBe(1);
    expect(s.attempts[0].status).toBe('submitted');
  });

  it('nộp lại sau khi đã chốt trả kết quả CŨ: lần nộp đầu là lần được tính', async () => {
    const { svc, s } = dung();
    const { attempt } = await svc.moLuot(1, 'A');
    await svc.nop(1, attempt.id, { A01: 1 });
    const lai = await svc.nop(1, attempt.id, { A01: 0 });
    expect(lai.result.items[0].outcome).toBe('incorrect');
    expect(s.responses).toHaveLength(3);
    const mo = await svc.moLuot(1, 'A');
    expect(mo.items).toEqual([]);
  });

  it('lượt của người khác và lượt không có trả CÙNG 404, không ghi gì', async () => {
    const { svc, s } = dung();
    const { attempt } = await svc.moLuot(1, 'A');
    const e1 = await svc.nop(2, attempt.id, { A01: 0 }).catch((e) => e);
    const e2 = await svc.nop(2, 99999, { A01: 0 }).catch((e) => e);
    expect(e1).toBeInstanceOf(NotFoundException);
    expect(e1.message).toBe(e2.message);
    await expect(svc.ketQua(2, attempt.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(s.attempts[0].status).toBe('started');
    expect(s.responses).toHaveLength(0);
  });

  it('khoá câu lạ và câu trả lời sai hình dạng → 400, không lặp lại thứ người gửi, không chốt lượt', async () => {
    const { svc, s } = dung();
    const { attempt } = await svc.moLuot(1, 'A');
    const e1 = await svc
      .nop(1, attempt.id, { '<img src=x>': 1 })
      .catch((e) => e);
    expect(e1).toBeInstanceOf(BadRequestException);
    expect(e1.message).not.toContain('<img');
    const e2 = await svc
      .nop(1, attempt.id, { A03: ['y', 'y', '<b>'] })
      .catch((e) => e);
    expect(e2).toBeInstanceOf(BadRequestException);
    expect(e2.message).not.toContain('<b>');
    expect(s.attempts[0].status).toBe('started');
  });

  it('hạn nộp: trong ân hạn thì không trễ; quá ân hạn vẫn chấm nhưng gắn cờ trễ', async () => {
    const a = dung();
    const m1 = await a.svc.moLuot(1, 'A');
    a.s.attempts[0].deadlineAt = new Date(Date.now() - AN_HAN_MS + 5_000);
    expect((await a.svc.nop(1, m1.attempt.id, { A01: 0 })).late).toBe(false);

    const b = dung();
    const m2 = await b.svc.moLuot(1, 'A');
    b.s.attempts[0].deadlineAt = new Date(Date.now() - AN_HAN_MS - 5_000);
    const r = await b.svc.nop(1, m2.attempt.id, { A01: 0 });
    expect(r.late).toBe(true);
    expect(r.result.items[0].outcome).toBe('correct');
    expect(b.s.attempts[0].late).toBe(true);
  });

  it('ghi câu trả lời hỏng giữa chừng thì lượt KHÔNG bị chốt (rollback), nộp lại được', async () => {
    const { svc, s, ghiLoi } = dung();
    const { attempt } = await svc.moLuot(1, 'A');
    ghiLoi.responsesCreateMany = new Error('mất kết nối');
    await expect(svc.nop(1, attempt.id, { A01: 0 })).rejects.toThrow(
      'mất kết nối',
    );
    expect(s.attempts[0].status).toBe('started');
    expect(s.responses).toHaveLength(0);
    ghiLoi.responsesCreateMany = undefined;
    expect((await svc.nop(1, attempt.id, { A01: 0 })).status).toBe('submitted');
  });

  it('xem kết quả: chưa nộp → 409; đã nộp → theo chiều, ghi "tham khảo", không có đáp án', async () => {
    const { svc } = dung();
    const { attempt } = await svc.moLuot(1, 'A');
    await expect(svc.ketQua(1, attempt.id)).rejects.toBeInstanceOf(
      ConflictException,
    );
    await svc.nop(1, attempt.id, { A01: 0, A02: 'BI_MAT_0\nBI_MAT_1' });
    const kq = await svc.ketQua(1, attempt.id);
    expect(kq.result.nature).toBe('tham_khao');
    expect(kq.rubricVersion).toBe('rb-test-1');
    expect(kq.scoringVersion).toBe('cham-v1');
    expect(kq.result.dimensions[0]).toEqual(
      expect.objectContaining({
        dimension: 'doc_code',
        correct: 2,
        available: 2,
      }),
    );
    // Câu trả lời của chính người học không quay lại trong kết quả, nên chuỗi đáp án cũng không.
    expect(JSON.stringify(kq)).not.toMatch(DAU_DAP_AN);
  });

  it('đề có câu hỏng (đáp án lọt vào phần gửi đi) → 503, không mở lượt', async () => {
    const { svc, s } = dung();
    s.items[0].prompt = { ...s.items[0].prompt, correct: 0 };
    await expect(svc.moLuot(1, 'A')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(s.attempts).toHaveLength(0);
  });
});
