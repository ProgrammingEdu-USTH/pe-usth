import { randomBytes, scrypt, timingSafeEqual } from 'crypto';
import { promisify } from 'util';
import { Semaphore } from '../concurrency/semaphore';

const scryptTho = promisify(scrypt) as (
  password: string,
  salt: string,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;

/**
 * MỘT lượt băm mỗi lúc cho cả tiến trình.
 *
 * Vì sao: scrypt async không chặn event loop, nhưng bốn luồng libuv vẫn ăn hết CPU. Máy chủ hiện chạy trên 0,1 CPU: đo
 * ở máy đo cùng hạn mức đó (23/12/2026), 40 người đăng nhập một lúc làm người ĐANG HỌC mở bài phải chờ 43 giây. Xếp
 * hàng ở đây thì người đang học mở bài trong khoảng 0,8 giây, còn người đăng nhập chờ lâu y như cũ (tổng việc không
 * đổi). Mỗi lượt giữ 32 MB, nên xếp hàng cũng bớt RAM lúc cao điểm.
 *
 * Chờ quá 60 giây thì Semaphore ném 503: khoảng 45 người đăng nhập cùng một lúc mới chạm mốc đó.
 */
const hangBam = new Semaphore(1, 60_000);

const scryptAsync: typeof scryptTho = (...args) =>
  hangBam.run(() => scryptTho(...args));

const N = 32768;
const R = 8;
const P = 1;
const KEY_LENGTH = 64;
const MAX_MEM = 64 * 1024 * 1024;

/**
 * Bản ASYNC là mặc định: scrypt N=32768 tốn ~50-100ms CPU + 32MB RAM mỗi lần —
 * dùng scryptSync sẽ CHẶN event loop, 20 người đăng nhập cùng lúc là toàn bộ
 * request khác (kể cả /health) đứng hình vài giây. crypto.scrypt async chạy
 * trong libuv threadpool nên event loop vẫn phục vụ request khác bình thường.
 */
export class WerkzeugScryptHasher {
  static async encode(password: string, salt?: string): Promise<string> {
    const usedSalt = salt ?? randomBytes(16).toString('hex');

    const derivedKey = await scryptAsync(password, usedSalt, KEY_LENGTH, {
      N,
      r: R,
      p: P,
      maxmem: MAX_MEM,
    });

    return `scrypt:${N}:${R}:${P}$${usedSalt}$${derivedKey.toString('hex')}`;
  }

  static async verify(password: string, stored: string): Promise<boolean> {
    const [meta, salt, hashHex] = stored.split('$');
    if (!meta || !salt || !hashHex) return false;

    const [method, nStr, rStr, pStr] = meta.split(':');
    if (method !== 'scrypt') return false;

    const N = Number(nStr);
    const r = Number(rStr);
    const p = Number(pStr);
    if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p))
      return false;

    const storedBuf = Buffer.from(hashHex, 'hex');

    const requiredMem = 128 * N * r;
    const maxmem = Math.ceil(requiredMem * 1.5);

    const derivedKey = await scryptAsync(password, salt, storedBuf.length, {
      N,
      r,
      p,
      maxmem,
    });
    if (derivedKey.length !== storedBuf.length) return false;
    return timingSafeEqual(derivedKey, storedBuf);
  }
}
