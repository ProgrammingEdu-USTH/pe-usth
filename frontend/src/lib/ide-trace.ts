import { IDE_LOAD_TIMEOUT_MS, dropIdeWorker, sharedIdeWorker } from '@/lib/ide-runner';
import type { TraceDocument, TraceRunInfo } from '@/lib/trace';

export type IdeTraceResult = { trace: TraceDocument; run: TraceRunInfo };

export class IdeTraceError extends Error {}

const TIMEOUT_MS = 20_000;

export function traceInBrowser(code: string): Promise<IdeTraceResult> {
  return new Promise((resolve, reject) => {
    let w: Worker;
    try {
      w = sharedIdeWorker();
    } catch (error) {
      reject(new IdeTraceError(`Không tạo được worker: ${String(error)}`));
      return;
    }

    let xong = false;
    const het = (fn: () => void) => {
      if (xong) return;
      xong = true;
      clearTimeout(hen);
      w.onmessage = null;
      w.onerror = null;
      fn();
    };

    const bo = (viSao: string) =>
      het(() => {
        w.terminate();
        dropIdeWorker();
        reject(new IdeTraceError(viSao));
      });
    let daChay = false;
    const doiTai = () => setTimeout(() => bo('tải Python không tiến thêm'), IDE_LOAD_TIMEOUT_MS);
    let hen = doiTai();

    w.onmessage = ({ data }) => {
      if (!data) return;
      if (data.loai && data.loai !== 'trace') return;
      if (data.type === 'started') {
        daChay = true;
        clearTimeout(hen);
        hen = setTimeout(() => bo('bộ ghi vết không trả lời trong 20 giây'), TIMEOUT_MS);
      } else if (data.type === 'progress' && !daChay) {
        clearTimeout(hen);
        hen = doiTai();
      } else if (data.type === 'result') het(() => resolve(data.result as IdeTraceResult));
      else if (data.type === 'fatal') {
        het(() => {
          w.terminate();
          dropIdeWorker();
          reject(new IdeTraceError(String(data.message)));
        });
      }
    };
    w.onerror = (event) => {
      het(() => {
        w.terminate();
        dropIdeWorker();
        reject(new IdeTraceError(event.message || 'worker dừng đột ngột'));
      });
    };

    w.postMessage({ type: 'trace', code });
  });
}
