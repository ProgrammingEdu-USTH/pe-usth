/**
 * Gửi mã cho bộ "Thử cho hỏng" trong worker Python của /ide. Cùng khuôn với `ide-trace.ts`: một worker chung, kết quả mang
 * nhãn `loai` để không nhận nhầm của lượt Chạy.
 */
import { IDE_LOAD_TIMEOUT_MS, dropIdeWorker, sharedIdeWorker, warmIdeRunner } from '../ide-runner.ts';
import { baoTai, tienTrinh } from '../tai-python.ts';
import type { KetQuaThu, TuyChon } from './kieu.ts';

/**
 * Bộ thử tự đếm bước nên vòng lặp vô hạn không giữ được nó. Hẹn này cho thứ bộ đếm không chen vào được: một lời gọi C không
 * bao giờ xong, hoặc một phép nhân số khổng lồ. Mỗi lượt thử bình thường dưới nửa giây, nên 4 giây im lặng là đã đứng hẳn.
 */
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
    // Nói được đầu vào nào làm máy đứng thì đó là một kết quả, không phải một lỗi của trang.
    const treo = () => het(() => {
      thayMay();
      resolve({ v: 1, ms: Math.round(performance.now() - batDau), loai: 'treo', goi: dangThu });
    });
    let batDau = 0;
    let dangThu: string | null = null;
    const doiTai = () => setTimeout(() => hong('tải Python không tiến thêm'), IDE_LOAD_TIMEOUT_MS);
    const doiLuot = () => setTimeout(treo, IM_LANG_MS);
    let hen = doiTai();
    // `addEventListener` chứ không gán `onmessage`: lượt Chạy và lượt ghi vết gán đè lên nhau trên cùng worker này.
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
          if (kq.hetBoNho) thayMay(); // bộ nhớ của worker chỉ tăng, không trả lại (đo ở ide-runner.ts)
          resolve(kq);
        });
      } else if (data.type === 'fatal') {
        // Đã chạy mã rồi mới sập thì là mã làm sập cả bộ chạy Python, không phải lỗi tải.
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
