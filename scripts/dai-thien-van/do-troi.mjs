// ĐO bầu trời chung trên máy có card thật (Chromium + ANGLE D3D11). In chuỗi renderer ở mọi lần: số của bộ vẽ bằng CPU
// không nói gì về card. Chạy lúc máy rảnh, không có build hay trình duyệt khác; tải CPU trước/sau được ghi cạnh số đo.
//   node scripts/dai-thien-van/do-troi.mjs [--bac=day,nhe] [--dpr=1.5] [--giay=5] [--card=roi] [--ra=<tệp.json>] [--anh=<thư mục>]
// `--card=roi`: ép Chromium dùng card mạnh (máy hai card mặc định có thể lấy card tích hợp).
// Thoát 2 nếu card là bộ vẽ bằng CPU (phép đo không dùng được).
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { cuaFrontend, mayChuTs, soBaiThat } from './may-chu-ts.mjs';

const doi = (ten, macDinh) => process.argv.find((a) => a.startsWith(`--${ten}=`))?.slice(ten.length + 3) ?? macDinh;
const phanVi = (a, p) => (a.length ? +[...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))].toFixed(2) : null);
const taiCpu = () => {
  try {
    return Number(execSync('powershell -NoProfile -c "(Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average"').toString().trim());
  } catch {
    return null;
  }
};

/* Trang thử: dựng trời, mỗi khung một bước khởi động rồi vẽ; ghi khoảng khung, JS mỗi khung và (sau 90 khung, kẻo bắt
   trang chờ card dịch shader) thời gian GPU. */
const TRANG = `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#050A14}canvas{display:block;width:100%;height:100%}</style>
<canvas></canvas><script type="module">
import { CAU_HINH, chonBac, docMoiTruong } from '/troi/bac.ts';
import { khoiTaoTroi } from '/troi/khoi-tao.ts';
import { ngamDai } from '/troi/khong-gian.ts';
const bac = new URLSearchParams(location.search).get('bac');
const tuChon = chonBac('tu', docMoiTruong());
const canvas = document.querySelector('canvas');
const tu = performance.now();
const troi = await khoiTaoTroi(canvas, bac, { soBai: ${JSON.stringify(soBaiThat())} });
const gl = canvas.getContext('webgl2'), mo = gl.getExtension('EXT_disjoint_timer_query_webgl2');
const kq = window.__kq = { tuChon, ten: troi.ten, dungMs: performance.now() - tu, veDauLuc: null, sanSangMs: null, khung: [], js: [], gpu: [] };
let truoc = 0, xong = false, t = 0, soKhung = 0, hoi = null;
function khung(now) {
  const a = performance.now();
  if (!xong && (xong = troi.buoc())) kq.sanSangMs = now - tu;
  let q = null;
  if (mo && xong && !hoi && ++soKhung > 90) { q = gl.createQuery(); gl.beginQuery(mo.TIME_ELAPSED_EXT, q); }
  troi.ve(ngamDai(innerWidth / innerHeight, CAU_HINH[bac].magMax), t, xong ? 1 : 0);
  if (q) { gl.endQuery(mo.TIME_ELAPSED_EXT); hoi = q; }
  else if (hoi && gl.getQueryParameter(hoi, gl.QUERY_RESULT_AVAILABLE)) {
    if (!gl.getParameter(mo.GPU_DISJOINT_EXT)) kq.gpu.push(gl.getQueryParameter(hoi, gl.QUERY_RESULT) / 1e6);
    gl.deleteQuery(hoi); hoi = null;
  }
  kq.veDauLuc ??= performance.now();
  if (xong && truoc) { kq.khung.push(now - truoc); kq.js.push(performance.now() - a); t += (now - truoc) / 1000; }
  truoc = now;
  requestAnimationFrame(khung);
}
requestAnimationFrame(khung);
</script>`;

const { chromium } = cuaFrontend('playwright');
const may = await mayChuTs(TRANG);
const co = ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'];
const trinh = await chromium.launch({ args: doi('card') === 'roi' ? [...co, '--force_high_performance_gpu'] : co });
const dpr = Number(doi('dpr', '1.5'));
const ketQua = { ngay: new Date().toISOString(), chromium: trinh.version(), khung: '1440×900', dpr, lan: [] };
for (const bac of doi('bac', 'day,nhe').split(',')) {
  const taiTruoc = taiCpu();
  const ctx = await trinh.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: dpr });
  const trang = await ctx.newPage();
  const loi = [];
  trang.on('pageerror', (e) => loi.push(String(e)));
  await trang.addInitScript(() => {
    window.__dai = [];
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__dai.push([e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true });
  });
  await trang.goto(`${may.url}?bac=${bac}`);
  await trang.waitForFunction(() => window.__kq?.sanSangMs != null, null, { timeout: 30000 }).catch((e) => loi.push(e.message));
  await trang.waitForTimeout(Number(doi('giay', '5')) * 1000);
  if (doi('anh')) await trang.screenshot({ path: join(doi('anh'), `troi-${bac}.png`) });
  const k = await trang.evaluate(() => window.__kq);
  const dai = await trang.evaluate(() => window.__dai);
  await ctx.close();
  if (!k) {
    ketQua.lan.push({ bac, loi });
    continue;
  }
  ketQua.lan.push({
    bac,
    renderer: k.ten,
    mayNayTuChon: k.tuChon,
    dungMs: +k.dungMs.toFixed(0),
    sanSangMs: k.sanSangMs && +k.sanSangMs.toFixed(0),
    soKhung: k.khung.length,
    khoangP95: phanVi(k.khung, 0.95),
    jsP50: phanVi(k.js, 0.5),
    jsP95: phanVi(k.js, 0.95),
    gpuP50: phanVi(k.gpu, 0.5),
    gpuP95: phanVi(k.gpu, 0.95),
    longTaskTruocVeDau: dai.filter(([s]) => s < k.veDauLuc).map(([, d]) => Math.round(d)),
    longTaskSauVeDau: dai.filter(([s]) => s >= k.veDauLuc).map(([, d]) => Math.round(d)),
    taiCpu: [taiTruoc, taiCpu()],
    loi,
  });
}
await trinh.close();
may.dong();
console.log(JSON.stringify(ketQua, null, 1));
if (doi('ra')) writeFileSync(doi('ra'), JSON.stringify(ketQua, null, 2));
if (ketQua.lan.some((l) => /swiftshader|llvmpipe|softpipe|software|basic render/i.test(l.renderer ?? ''))) process.exit(2);
