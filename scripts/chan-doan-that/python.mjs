// Bộ chấm của trang, chạy nguyên bản ngoài trình duyệt: arena/grader.js → grader.worker.js → harness (luật cấm import, trần số bước).
// `Worker` của trình duyệt được giả bằng worker_threads, cùng cách với frontend/e2e/unit/arena-grader.test.mjs.
import { Worker as NodeWorker } from 'node:worker_threads';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const GOC = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ARENA = resolve(process.env.ARENA_DIR || join(GOC, 'frontend/public/goc-hoc/may-tinh/arena'));
const PYO = join(GOC, 'frontend/public/pyodide/v314.0.7');
const PYO_URL = (process.platform === 'win32' ? PYO.replace(/^[A-Za-z]:/, '') : PYO).replace(/\\/g, '/') + '/';
const BOOT = `
const { parentPort, workerData } = require('node:worker_threads');
globalThis.self = globalThis;
self.postMessage = (d) => parentPort.postMessage(d);
const q = []; let ready = false;
const deliver = (d) => { if (d?.type === 'init') d = { ...d, indexURL: workerData.indexURL }; self.onmessage?.({ data: d }); };
parentPort.on('message', (d) => (ready ? deliver(d) : q.push(d)));
import(workerData.url).then(() => { ready = true; q.splice(0).forEach(deliver); }, (e) => parentPort.postMessage({ type: 'fatal', message: String(e) }));
`;
const song = new Set();
globalThis.Worker = class extends EventTarget {
  constructor(url) {
    super();
    this.w = new NodeWorker(BOOT, { eval: true, workerData: { url: String(url), indexURL: PYO_URL } });
    song.add(this.w);
    this.w.on('message', (data) => this.dispatchEvent(Object.assign(new Event('message'), { data })));
    this.w.on('error', () => this.dispatchEvent(new Event('error')));
    this.w.on('exit', () => song.delete(this.w));
  }
  postMessage(d) { this.w.postMessage(d); }
  terminate() { void this.w.terminate(); }
};
globalThis.location ??= { origin: 'http://localhost:3000', hostname: 'localhost' };
const nap = (t) => import(pathToFileURL(join(ARENA, t)).href);
export const [G, C, S] = await Promise.all(['grader.js', 'cham.js', 'soi.js'].map(nap));
export const dongHet = async () => { await new Promise((r) => setTimeout(r, 200)); await Promise.all([...song].map((w) => w.terminate())); };
