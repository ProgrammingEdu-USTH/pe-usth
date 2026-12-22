/**
 * DẤU VÂN của bản ảnh Boong quan sát: băm địa lý (mặt trời, hành tinh, bốn mốc, số bài từng chặng) mà ảnh được chụp từ đó.
 * `chup-boong.mjs` ghi dấu vào `boong-anh.json`; `boong-quan-sat.test.mjs` tính lại và đỏ khi lệch, vì nhãn đặt theo địa lý
 * MỚI trên ảnh CŨ thì chỉ vào chỗ trống. Dấu chỉ bắt lệch HÌNH; đổi riêng màu hay shader thì người sửa tự chụp lại.
 */
import { createHash } from 'node:crypto';

import * as DiaLy from '../../frontend/src/lib/dai-thien-van/boong/dia-ly.ts';
import { TI_LE_GAN, TOAN_CANH } from '../../frontend/src/lib/dai-thien-van/boong/toan-canh.ts';
import { soBaiThat } from './may-chu-ts.mjs';

export function dauBoong() {
  const so = soBaiThat();
  const hinh = DiaLy.MOC.map((m) => DiaLy.hinhMoc(m.ma, so[m.ma]));
  const gan = DiaLy.MOC.map((m, k) => DiaLy.mayMoc(m, hinh[k], 0, 0, TI_LE_GAN));
  const chuoi = JSON.stringify([DiaLy.MAT_TROI, DiaLy.ROI, DiaLy.HANH_TINH, DiaLy.MOC, hinh, gan, TOAN_CANH], (_, v) =>
    typeof v === 'number' ? Number(v.toFixed(4)) : v,
  );
  return createHash('sha256').update(chuoi).digest('hex').slice(0, 16);
}
