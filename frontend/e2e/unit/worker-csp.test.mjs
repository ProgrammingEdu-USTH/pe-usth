import { strict as assert } from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const config = readFileSync(new URL('../../next.config.ts', import.meta.url), 'utf8');

function khoiWorkerCsp() {
  const m = /const workerCsp = \[([\s\S]*?)\]\.join/.exec(config);
  assert.ok(m, 'không tìm thấy khai báo workerCsp trong next.config.ts');
  return m[1];
}

function danhSachKhai() {
  const m = /const PYTHON_WORKERS = \[([\s\S]*?)\];/.exec(config);
  assert.ok(m, 'không tìm thấy PYTHON_WORKERS trong next.config.ts');
  return [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
}

function workerTrenDia() {
  const dir = new URL('../../public/static/js/', import.meta.url);
  return readdirSync(dir).filter((f) => f.endsWith('.worker.js'));
}

test('CSP của worker KHÔNG mang API_ORIGIN — đây là ca bắt lỗi', () => {
  const khoi = khoiWorkerCsp();
  assert.ok(
    /connect-src 'self'/.test(khoi),
    "workerCsp phải có connect-src 'self'",
  );
  assert.ok(
    !/API_ORIGIN/.test(khoi),
    'workerCsp có API_ORIGIN — code học viên gọi được /auth/refresh kèm cookie phiên',
  );
});

test('CSP của TRANG vẫn phải có API_ORIGIN, nếu không thì apiFetch chết', () => {
  const m = /^const csp = \[([\s\S]*?)\]\.join/m.exec(config);
  assert.ok(m, 'không tìm thấy khai báo csp của trang');
  assert.ok(/connect-src 'self' \$\{API_ORIGIN\}/.test(m[1]), 'csp của trang mất API_ORIGIN');
});

test('entry của worker nằm SAU entry "/(.*)" — sai thứ tự là mất tác dụng', () => {
  const chung = config.indexOf('source: "/(.*)"');
  const rieng = config.indexOf('...PYTHON_WORKERS.map');
  assert.ok(chung > -1 && rieng > -1, 'thiếu một trong hai entry');
  assert.ok(
    rieng > chung,
    'entry worker phải nằm sau "/(.*)": Next.js lấy entry SAU khi hai entry cùng khớp và cùng tên header',
  );
});

test('MỌI worker trên đĩa đều được khai — thêm worker mới mà quên là trượt ở đây', () => {
  const dia = workerTrenDia();
  const khai = danhSachKhai();
  assert.ok(dia.length >= 3, `chỉ thấy ${dia.length} worker trên đĩa`);
  for (const f of dia) {
    assert.ok(khai.includes(f), `${f} chạy mã Python nhưng không có trong PYTHON_WORKERS`);
  }
});

test('không khai thừa tên file không tồn tại', () => {
  const dia = new Set(workerTrenDia());
  for (const f of danhSachKhai()) {
    assert.ok(dia.has(f), `PYTHON_WORKERS khai "${f}" nhưng file không tồn tại`);
  }
});

test('mỗi worker tự bỏ `Worker` trước khi chạy mã học viên', () => {
  for (const f of workerTrenDia()) {
    const src = readFileSync(
      new URL(`../../public/static/js/${f}`, import.meta.url),
      'utf8',
    );
    assert.ok(
      /^delete self\.Worker;/m.test(src),
      `${f} thiếu "delete self.Worker" — học viên tạo được worker con từ file cùng origin, và worker con đó nhận CSP của trang (có API_ORIGIN)`,
    );
  }
});

test('worker không gọi ra ngoài origin — nếu có thì connect-src \'self\' sẽ chặn', () => {
  for (const f of workerTrenDia()) {
    const src = readFileSync(
      new URL(`../../public/static/js/${f}`, import.meta.url),
      'utf8',
    );
    const ngoai = [...src.matchAll(/https?:\/\/[^\s'"`)]+/g)]
      .map((m) => m[0])
      .filter((u) => {
        const dong = src.slice(0, src.indexOf(u)).split('\n').pop();
        return !/^\s*(\*|\/\/)/.test(dong);
      });
    assert.deepEqual(ngoai, [], `${f} có URL khác origin: ${ngoai.join(', ')}`);
  }
});
