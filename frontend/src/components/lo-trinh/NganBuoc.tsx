'use client';

import Link from 'next/link';
import { useState } from 'react';

import { BUOC, CAU_THU, DA_BIET, buocDaBiet, chuyen, themBuoc, type LoTrinh, type MaBiet, type MaBuoc } from '@/lib/lo-trinh/cua-ban';
import { goiYTiep, hocSau, lapKeHoach, type CayBai, type KeHoach, type TrangThaiBai } from '@/lib/lo-trinh/ke-hoach';
import type { HoSo } from '@/lib/ho-so/kieu';

import { viecThay } from './GoiYHoc';
import { HinhBuoc } from './HinhVe';
import KhungNgan from './KhungNgan';
import rieng from './cua-ban.module.css';
import styles from './lo-trinh.module.css';

const NHAN_BAI: Record<Exclude<TrangThaiBai, 'con'>, string> = { xong: '✓ Đã học', vung: '✓ Đã vững', biet: 'Đã biết', bo: 'Đã bỏ' };
/** Bước dài (viết chương trình có 16 bài) thì chỉ hiện mấy bài sắp học, để nút ở cuối ngăn không bị đẩy đi quá xa. */
const HIEN = 5;

/** Ngăn chi tiết của một bước: câu chuyện, điều giữ lâu, công cụ hôm nay, thứ sẽ vẽ, rồi bài học. */
export default function NganBuoc({
  id, l, cay, hs, kh, onMo, onXong, onBiet, onBo, onThem, onDong, taiCho,
}: {
  id: MaBuoc;
  l: LoTrinh;
  cay: CayBai;
  hs: HoSo;
  kh: KeHoach;
  onMo: (m: MaBuoc) => void;
  onXong: () => void;
  onBiet: (k: MaBiet) => void;
  onBo: () => void;
  onThem: () => void;
  onDong: () => void;
  /** Màn rộng: nằm ngay trên bảng thay vì trượt ra che bản vẽ. */
  taiCho?: boolean;
}) {
  const [tra, setTra] = useState<{ id: MaBuoc; chon: number } | null>(null);
  const [het, setHet] = useState<MaBuoc | null>(null);
  const b = BUOC[id], trong = l.thu.includes(id), biet = buocDaBiet(l).includes(id);
  /* Bước chưa có trong lộ trình thì tính thử như đã thêm, để nói trước là thêm bao nhiêu bài. */
  const thuThem = trong ? l : themBuoc(l, id), khXem = trong ? kh : lapKeHoach(thuThem, cay, hs);
  const ds = khXem.cuaBuoc[id] ?? [], themBai = khXem.con - kh.con;
  const toi = goiYTiep(chuyen(thuThem, id, 0), cay, hs, khXem).chinh;
  const tiep = !khXem.qua.has(id) && toi?.ma ? cay.bai[toi.ma] : null, thay = ds.length ? null : viecThay(id);
  const dau = Math.max(0, Math.min(ds.findIndex((x) => khXem.tt[x] === 'con'), ds.length - HIEN));
  const hien = het === id || ds.length <= HIEN + 1 ? ds : ds.slice(dau, dau + HIEN);
  const thieu = b.can.filter((r) => !kh.qua.has(r));
  const khoaBiet = (Object.keys(DA_BIET) as MaBiet[]).find((k) => DA_BIET[k].buoc.includes(id));
  const thu = biet ? CAU_THU[id] : undefined, chon = tra?.id === id ? tra.chon : null;

  return (
    <KhungNgan khoa={id} tenId="lt-ten-buoc" onDong={onDong} taiCho={taiCho}>
      <div className={styles.nganDau}>
        <span className={styles.nhanKhoa}>
          {!trong ? 'Chưa có trong lộ trình' : biet ? 'Bạn đã biết phần này' : l.xong.includes(id) ? 'Đã xong' : `Bước ${l.thu.indexOf(id) + 1} trên ${l.thu.length}`}
        </span>
        <button type="button" className={styles.dongNgan} aria-label="Đóng" onClick={onDong}>
          ✕
        </button>
      </div>
      <h2 id="lt-ten-buoc" data-ngan-dau tabIndex={-1}>
        {b.ten}
      </h2>
      <p className={rieng.chuyen}>{b.chuyen}</p>

      {tiep ? (
        <Link className={styles.hocTiep} href={tiep.href}>
          <b>{toi!.buoc !== id ? `Học bài này của bước ${thuThem.thu.indexOf(toi!.buoc) + 1} trước đã` : ds.some((x) => khXem.tt[x] === 'xong') ? 'Học tiếp' : 'Vào học'}</b>
          <span>
            {tiep.code} · {tiep.ten}
          </span>
        </Link>
      ) : (
        thay && (
          <a className={styles.hocTiep} href={thay.href} {...(thay.ngoai ? { target: '_blank', rel: 'noreferrer' } : {})}>
            <b>{thay.nut}</b>
            <span>{thay.ten}{thay.ngoai && ' ↗'}</span>
          </a>
        )
      )}

      <dl className={rieng.haiCot}>
        <div>
          <dt>Điều giữ lâu</dt>
          <dd>{b.nguyenLy}</dd>
        </div>
        <div>
          <dt>Công cụ hôm nay</dt>
          <dd>{b.congCu}</dd>
        </div>
      </dl>

      <figure className={rieng.seVe}>
        <HinhBuoc ma={id} className={rieng.hinhTo} />
        <figcaption>
          <b>Bạn làm ra: {b.ve}</b>
          <span>{b.veMoTa}</span>
        </figcaption>
      </figure>

      {thieu.length > 0 && (
        <div className={styles.nhomLienQuan}>
          <h4>Nên học trước</h4>
          <ul>
            {thieu.map((r) => (
              <li key={r}>
                <button type="button" className={styles.chipNut} onClick={() => onMo(r)}>
                  {BUOC[r].ten}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {thu && (
        <section className={rieng.cauThu} aria-label="Thử một câu">
          <h3>Thử một câu cho chắc</h3>
          <p>{thu.hoi}</p>
          <div>
            {thu.chon.map((c, i) => (
              <button
                key={c}
                type="button"
                className={chon === null ? undefined : i === thu.dung ? rieng.dung : i === chon ? rieng.sai : undefined}
                aria-pressed={chon === i}
                onClick={() => setTra({ id, chon: i })}
              >
                {c}
              </button>
            ))}
          </div>
          {chon !== null && (
            <p role="status">
              <b>{chon === thu.dung ? 'Đúng.' : 'Chưa đúng.'}</b> {thu.vi}
            </p>
          )}
        </section>
      )}

      {ds.length > 0 && (
        <section className={`${styles.theBai} ${rieng.baiBuoc}`} aria-label="Bài học của bước này">
          <h3>{ds.length === 1 ? '1 bài' : `${ds.length} bài, học theo thứ tự này`}</h3>
          <ul>
            {hien.map((ma) => {
              const x = cay.bai[ma], t = khXem.tt[ma], vao = t === 'con' && x.can.every((c) => khXem.tt[c] !== 'con');
              return (
                <li key={ma}>
                  <Link href={x.href}>
                    <b>
                      {ma} · {x.ten}
                    </b>
                    <em className={t !== 'con' ? styles.daHoc : vao ? undefined : rieng.chuaToi}>{t !== 'con' ? NHAN_BAI[t] : vao ? 'Học' : 'Học sau'}</em>
                  </Link>
                </li>
              );
            })}
          </ul>
          {hien.length < ds.length && <button type="button" className={rieng.nut} onClick={() => setHet(id)}>Xem đủ {ds.length} bài</button>}
        </section>
      )}
      {b.phu !== 'du' && (
        <p className={rieng.phu}>{b.phu === 'chua' ? 'Bước này chưa có bài vừa sức trên Programming EDU, nên bạn tự làm rồi đánh dấu.' : 'Bài hiện có mới dạy một phần của bước này. Phần còn lại đọc thêm ở tài liệu ngoài.'}</p>
      )}
      {b.sau && (
        <div className={rieng.sau}>
          <h4>Để dành, học sâu hơn</h4>
          <ul>
            {hocSau(id, khXem, cay).map(({ ma, thieu: n }) => (
              <li key={ma}>
                <Link href={cay.bai[ma].href}>{cay.bai[ma].ten}</Link>{' '}
                <span>{khXem.nha[ma] && l.thu.includes(khXem.nha[ma]) ? `có ở bước ${l.thu.indexOf(khXem.nha[ma]) + 1}` : n ? `cần thêm ${n} bài nữa` : 'học được rồi'}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(b.choi || b.doc) && (
        <section className={styles.theDoc} aria-label="Học thêm">
          <h3>Học thêm</h3>
          <ul>
            {b.choi?.map((x) => (
              <li key={x.href}>
                <a href={x.href}>Quán Mây: {x.ten}</a>
              </li>
            ))}
            {b.doc?.map((x) => (
              <li key={x.href}>
                <a href={x.href} target="_blank" rel="noreferrer">
                  {x.ten} <span aria-hidden="true">↗</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className={rieng.nutNgan}>
        {trong ? (
          <>
            {!biet && (
              <button type="button" className={rieng.nutChinh} aria-pressed={l.xong.includes(id)} onClick={onXong}>
                {l.xong.includes(id) ? '✓ Đã xong, bấm để bỏ dấu' : 'Đánh dấu đã xong'}
              </button>
            )}
            {khoaBiet && !l.xong.includes(id) && (
              <button type="button" className={rieng.nut} onClick={() => onBiet(khoaBiet)}>
                {biet ? 'Mình muốn học lại' : 'Mình biết phần này rồi'}
              </button>
            )}
            <button type="button" className={rieng.nut} onClick={onBo}>
              Bỏ khỏi lộ trình
            </button>
          </>
        ) : (
          <button type="button" className={rieng.nutChinh} onClick={onThem}>
            Thêm vào lộ trình{themBai > 0 && ` (thêm ${themBai} bài)`}
          </button>
        )}
      </div>
    </KhungNgan>
  );
}
