import { CAU, luaChon, type BuocHoi } from '@/lib/ho-so/cau-khao-sat';
import type { KhaoSat } from '@/lib/ho-so/kieu';

import css from './ho-so.module.css';

/** Một câu khảo sát. Câu chọn một thì bấm là sang câu sau; câu chọn nhiều có nút Tiếp. */
export default function CauKhaoSat({ buoc, khaoSat, tienDo, khoa, onChon, onTiep }: {
  buoc: BuocHoi;
  khaoSat: KhaoSat;
  tienDo: string | null;
  /** Màn vừa đổi: chưa nhận cú bấm nào trong chốc lát. */
  khoa: boolean;
  onChon: (giaTri: string | string[]) => void;
  onTiep: () => void;
}) {
  const cau = CAU[buoc];
  const cac = luaChon(buoc, khaoSat);
  const v = khaoSat[cau.truong];
  const dang = Array.isArray(v) ? v : v ? [v] : [];
  const daChon = cac.filter((c) => (dang as string[]).includes(c.ma)).length;
  const bam = (ma: string) => {
    if (cau.kieu === 'mot') onChon(ma);
    else onChon((dang as string[]).includes(ma) ? dang.filter((x) => x !== ma) : [...dang, ma]);
  };
  return (
    <>
      <h2 tabIndex={-1}>{tienDo && <small>{tienDo}</small>}{cau.hoi}</h2>
      <p>{cau.vi}</p>
      <div className={css.chon} role="group" aria-label={cau.hoi}>
        {cac.map((c) => {
          const o = (dang as string[]).indexOf(c.ma);
          return (
            <button key={c.ma} type="button" disabled={khoa} aria-pressed={o >= 0} onClick={() => bam(c.ma)}>
              {cau.kieu !== 'mot' && <i aria-hidden="true">{o < 0 ? '' : cau.kieu === 'xep' ? o + 1 : '✓'}</i>}
              <span><b>{c.ten}</b>{c.mo && <span>{c.mo}</span>}</span>
            </button>
          );
        })}
      </div>
      {cau.kieu !== 'mot' && (
        <button type="button" className={css.nutChinh} disabled={khoa || (cau.kieu === 'xep' && !daChon)} onClick={onTiep}>
          {cau.kieu === 'nhieu' && !daChon ? 'Chưa có việc nào' : 'Tiếp'}
        </button>
      )}
    </>
  );
}
