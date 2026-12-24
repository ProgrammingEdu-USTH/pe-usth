import { IDE_LOAD_TIMEOUT_MS, dropIdeWorker, sharedIdeWorker, warmIdeRunner } from '../ide-runner.ts';
import { baoTai, tienTrinh } from '../tai-python.ts';
import type { KetQuaThu, TuyChon } from './kieu.ts';

const IM_LANG_MS = 4_000;

export function thuTrongTrinhDuyet(code: string, tuy: TuyChon = {}): Promise<KetQuaThu> {
  return new Promise((resolve, reject) => {
    let w: Worker;
    try {
      w = sharedIdeWorker();
    } catch (error) {
      reject(new Error(String(error)));
      return;
    }
    let xong = false;
    const het = (fn: () => void) => {
      if (xong) return;
      xong = true;
      clearTimeout(hen);
      baoTai(null);
      w.removeEventListener('message', nghe);
      w.removeEventListener('error', loiMay);
      fn();
    };
    const thayMay = () => {
      w.terminate();
      dropIdeWorker();
      warmIdeRunner();
    };
    const hong = (viSao: string) => het(() => {
      thayMay();
      reject(new Error(viSao));
    });
    const treo = () => het(() => {
      thayMay();
      resolve({ v: 1, ms: Math.round(performance.now() - batDau), loai: 'treo', goi: dangThu });
    });
    let batDau = 0;
    let dangThu: string | null = null;
    const doiTai = () => setTimeout(() => hong('tải Python không tiến thêm'), IDE_LOAD_TIMEOUT_MS);
    const doiLuot = () => setTimeout(treo, IM_LANG_MS);
    let hen = doiTai();
    function nghe({ data }: MessageEvent) {
      if (!data || (data.loai && data.loai !== 'thu')) return;
      if (data.type === 'started') {
        batDau = performance.now();
        clearTimeout(hen);
        hen = doiLuot();
      } else if (data.type === 'dang-thu') {
        dangThu = String(data.goi);
        clearTimeout(hen);
        hen = doiLuot();
      } else if (data.type === 'progress') {
        if (!batDau) {
          clearTimeout(hen);
          hen = doiTai();
        }
        const goi = [...code.matchAll(/^\s*(?:import|from)\s+(numpy|pandas|matplotlib)\b/gm)].map((m) => m[1]);
        baoTai(data.xong ? null : tienTrinh(data.bytes, goi));
      } else if (data.type === 'result') {
        het(() => {
          const kq = data.result as KetQuaThu;
          if (kq.hetBoNho) thayMay();
          resolve(kq);
        });
      } else if (data.type === 'fatal') {
        if (batDau) treo();
        else hong(String(data.message));
      }
    }
    function loiMay(event: ErrorEvent) {
      hong(event.message || 'worker dừng đột ngột');
    }
    w.addEventListener('message', nghe);
    w.addEventListener('error', loiMay);
    w.postMessage({ type: 'thu', code, tuy });
  });
}
