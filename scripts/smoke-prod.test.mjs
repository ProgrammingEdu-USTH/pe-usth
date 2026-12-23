// Kiểm `smoke-prod.mjs` bằng fetch GIẢ: không ca nào chạm mạng hay production.
// Chạy: node --test scripts/smoke-prod.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chaySmoke, cungSha, docShaTrang } from './smoke-prod.mjs';

const FE = 'https://fe.test/';
const BE = 'https://be.test';
const SHA = '6ef8c74aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';

function traLoi(status, body, headers = {}) {
  return {
    status,
    headers: new Headers(headers),
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  };
}

/** Production "khoẻ": trang chủ mang pe-build, /health và /health/ready đều ổn. */
function khoe(sua = {}) {
  const tuyen = {
    [FE]: () => traLoi(200, `<html><head><meta name="pe-build" content="${sua.feSha ?? '6ef8c74'}" /></head></html>`),
    [`${BE}/health`]: () => traLoi(200, sua.health ?? { status: 200, message: 'ok', db: 'up' }),
    [`${BE}/health/ready`]: () =>
      sua.ready ?? traLoi(200, { status: 200, message: 'ready', db: 'up' }),
    ...sua.tuyen,
  };
  const goi = [];
  const fetchImpl = async (url, init) => {
    goi.push({ url, method: init?.method });
    // Như fetch thật: header có ký tự > 255 thì ném. Thiếu dòng này, user-agent
    // tiếng Việt qua cả 11 ca rồi hỏng ở lần chạy production đầu tiên.
    new Headers(init?.headers);
    const f = tuyen[url];
    if (!f) throw new Error(`url lạ ${url}`);
    return f(init);
  };
  return { fetchImpl, goi };
}

const chay = (f, them = {}) =>
  chaySmoke({ frontend: FE, backend: BE, sha: SHA, timeoutMs: 200, fetchImpl: f.fetchImpl, ...them });

const ket = (r, ten) => r.hang.find((h) => h.ten === ten)?.ket;

test('production khoẻ, đúng SHA: thoát 0, SHA backend là CHƯA ĐO chứ không đạt giả', async () => {
  const f = khoe();
  const r = await chay(f);
  assert.equal(r.thoat, 0, JSON.stringify(r.hang));
  assert.equal(ket(r, 'SHA bản dựng frontend'), 'dat');
  assert.equal(ket(r, 'DB sẵn sàng (/health/ready)'), 'dat');
  assert.equal(ket(r, 'SHA bản dựng backend'), 'chua-do');
  assert.equal(ket(r, 'Không lộ thông tin nhạy cảm'), 'dat');
});

test('chỉ GET, đúng 5 request, không chạm /api hay trang bài học', async () => {
  const f = khoe();
  await chay(f);
  assert.equal(f.goi.length, 5);
  assert.ok(f.goi.every((g) => g.method === 'GET'));
  assert.ok(f.goi.every((g) => !/\/api\/|\/lesson/.test(g.url)), JSON.stringify(f.goi));
});

test('frontend lệch SHA: thoát 1', async () => {
  const r = await chay(khoe({ feSha: 'de19495' }));
  assert.equal(r.thoat, 1);
  assert.equal(ket(r, 'SHA bản dựng frontend'), 'truot');
});

test('thiếu thẻ pe-build hoặc bản dựng "dev": thoát 1', async () => {
  const f = khoe({ tuyen: { [FE]: () => traLoi(200, '<html></html>') } });
  assert.equal((await chay(f)).thoat, 1);
  assert.equal((await chay(khoe({ feSha: 'dev' }))).thoat, 1);
});

test('DB chết: /health vẫn 200 nhưng /health/ready 503 → thoát 1', async () => {
  const r = await chay(
    khoe({
      health: { status: 200, message: 'ok', db: 'down' },
      ready: traLoi(503, { status: 503, message: 'DB không với tới được', db: 'down' }),
    }),
  );
  assert.equal(r.thoat, 1);
  assert.equal(ket(r, 'Backend /health trả lời'), 'dat');
  assert.equal(ket(r, 'DB sẵn sàng (/health/ready)'), 'truot');
});

test('quá hạn giờ: thoát 1, nói rõ "quá hạn", và không treo', async () => {
  const f = khoe({
    tuyen: {
      [`${BE}/health`]: (init) =>
        new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted')))),
    },
  });
  const t0 = Date.now();
  const r = await chay(f, { timeoutMs: 50 });
  assert.ok(Date.now() - t0 < 2000);
  assert.equal(r.thoat, 1);
  const h = r.hang.find((x) => x.ten === 'Backend /health trả lời');
  assert.equal(h.ket, 'truot');
  assert.match(h.chiTiet, /quá hạn 50 ms/);
});

test('quá hạn kể cả khi fetch không tôn trọng tín hiệu huỷ', async () => {
  const f = khoe({ tuyen: { [FE]: () => new Promise(() => {}) } });
  const r = await chay(f, { timeoutMs: 50 });
  assert.equal(r.thoat, 1);
  assert.match(r.hang.find((x) => x.ten === 'Trang chủ trả lời').chiTiet, /quá hạn/);
});

test('lỗi mạng: thoát 1 kèm mã lỗi, các phép kiểm khác vẫn chạy', async () => {
  const f = khoe({
    tuyen: {
      [FE]: () => {
        throw new TypeError('fetch failed', { cause: { code: 'ENOTFOUND' } });
      },
    },
  });
  const r = await chay(f);
  assert.equal(r.thoat, 1);
  assert.match(r.hang[0].chiTiet, /ENOTFOUND/);
  assert.equal(ket(r, 'DB sẵn sàng (/health/ready)'), 'dat');
});

test('backend báo SHA: lệch thì đỏ; --doi-backend-sha mà chưa có SHA thì đỏ', async () => {
  const lech = await chay(khoe({ health: { status: 200, message: 'ok', db: 'up', build: 'de19495' } }));
  assert.equal(ket(lech, 'SHA bản dựng backend'), 'truot');
  const dung = await chay(khoe({ health: { status: 200, message: 'ok', db: 'up', build: '6ef8c74' } }));
  assert.equal(ket(dung, 'SHA bản dựng backend'), 'dat');
  assert.equal(dung.thoat, 0);
  const doi = await chay(khoe(), { doiBackendSha: true });
  assert.equal(ket(doi, 'SHA bản dựng backend'), 'truot');
  assert.equal(doi.thoat, 1);
});

// T-06: backend thật trả khoá `sha` (40 ký tự từ RENDER_GIT_COMMIT) hoặc `sha: null`.
test('T-06: khoá `sha` của /health được đọc; `sha: null` là chưa đo, không đỏ', async () => {
  const dung = await chay(khoe({ health: { status: 200, message: 'ok', db: 'up', sha: SHA } }));
  assert.equal(ket(dung, 'SHA bản dựng backend'), 'dat');
  assert.equal(ket(dung, 'Không lộ thông tin nhạy cảm'), 'dat');
  const rong = await chay(khoe({ health: { status: 200, message: 'ok', db: 'up', sha: null } }));
  assert.equal(ket(rong, 'SHA bản dựng backend'), 'chua-do');
  assert.equal(rong.thoat, 0);
});

test('lộ thông tin: x-powered-by, stack trace, trường `error` trong /health → thoát 1', async () => {
  const xp = await chay(
    khoe({ tuyen: { [`${BE}/health`]: () => traLoi(200, { status: 200, message: 'ok', db: 'up' }, { 'x-powered-by': 'Express' }) } }),
  );
  assert.equal(ket(xp, 'Không lộ thông tin nhạy cảm'), 'truot');
  const st = await chay(
    khoe({ ready: traLoi(503, 'Error: x\n    at PrismaService.$queryRaw (/app/dist/main.js:10:5)') }),
  );
  assert.equal(ket(st, 'Không lộ thông tin nhạy cảm'), 'truot');
  const er = await chay(khoe({ health: { status: 200, message: 'ok', db: 'down', error: 'password authentication failed for user x' } }));
  assert.equal(ket(er, 'Không lộ thông tin nhạy cảm'), 'truot');
});

test('so SHA theo tiền tố, tối thiểu 7 ký tự', () => {
  assert.ok(cungSha('6ef8c74', SHA));
  assert.ok(!cungSha('6ef8c7', '6ef8c74'));
  assert.ok(!cungSha('de19495', SHA));
  assert.ok(!cungSha(null, SHA));
  assert.equal(docShaTrang('<meta name="pe-build" content="abc1234">'), 'abc1234');
});
