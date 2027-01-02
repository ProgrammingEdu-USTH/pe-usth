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
