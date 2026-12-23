'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { SO_NGAY_NGHI, baiVuong, chuNgay, chuTrang, cupTrong, viecCup, type Cup } from '@/lib/cup';
import { khoaBai } from '@/lib/ho-so/kieu';
import type { BaiNut } from '@/lib/lo-trinh/tong';
import type { VungNut } from '@/lib/lo-trinh/vung';
import { phienTrongMay, taiKhoanCua } from '@/lib/so-nguoi-hoc';

import { useHoSo } from '../ho-so/useHoSo';
import KiemTraPhan from '../lo-trinh/KiemTraPhan';
import { useVung } from '../lo-trinh/useVung';
import styles from './cup.module.css';
import LanHai from './LanHai';

const nghe = (goi: () => void) => {
  window.addEventListener('hashchange', goi);
  return () => window.removeEventListener('hashchange', goi);
};

/** Kệ cúp, và màn riêng của từng cúp ở `#<phần>` để nút quay lại của trình duyệt dùng được. */
export default function KeCupView({ bai }: { bai: Record<string, BaiNut[]> }) {
  const { vung, cup, coPhien, lamMoi } = useVung();
  const { hoSo, sanSang } = useHoSo();
  const dauTrang = useRef<HTMLHeadingElement>(null);
  const phan = useSyncExternalStore(nghe, () => window.location.hash.slice(1), () => '');

  /* Chưa có phiên thì chắc chắn chưa có cúp nào, nên vẽ kệ trống mà không hỏi máy chủ. Có phiên mà không đọc được thì KHÔNG vẽ
     kệ trống: người đang có ba cúp sẽ tưởng mình mất cả ba. */
  const ke = cup ?? (coPhien === false ? cupTrong() : null);
  const dangMo = ke?.find((c) => c.phan === phan) ?? null;
  const idMo = dangMo?.phan ?? '';

  const truoc = useRef(idMo);
  useEffect(() => {
    if (truoc.current === idMo) return;
    truoc.current = idMo;
    window.scrollTo({ top: 0 });
    dauTrang.current?.focus({ preventScroll: true });
  }, [idMo]);

  return (
    <main className={styles.trang} data-ke-cup="">
      <div className={styles.giay}>
        {dangMo ? (
          <MotCup key={idMo} cup={dangMo} bai={bai[idMo] ?? []} vung={vung[idMo]} coPhien={coPhien} onNop={lamMoi} dauTrang={dauTrang}
            vuong={sanSang && !hoSo.tatGoiY ? baiVuong(bai[idMo] ?? [], hoSo) : []} />
        ) : (
          <>
            <h1 ref={dauTrang} tabIndex={-1}>Kệ cúp</h1>
            <p className={styles.luat}>
              Mỗi cúp cần hai lần đạt: bài kiểm tra cuối phần, rồi một đề khác sau ít nhất {SO_NGAY_NGHI} ngày.
            </p>
            {ke && <ViecTiep cups={ke} bai={bai} hoSo={sanSang ? hoSo : null} coPhien={coPhien} />}
            {ke ? (
              <ul className={styles.ke}>
                {ke.map((c) => (
                  <li key={c.phan}>
                    <a href={`#${c.phan}`} data-trang={c.trang}>
                      <HinhCup cup={c} />
                      <b>{c.ten}</b>
                      <span>{coPhien ? chuTrang(c) : `${(bai[c.phan] ?? []).length} bài`}</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.trong} role="status">
                {coPhien ? 'Chưa đọc được cúp của bạn từ máy chủ. Cúp đã có vẫn được giữ; tải lại trang sau ít phút.' : 'Đang mở kệ cúp…'}
              </p>
            )}
            <p className={styles.gioiHan}>
              Có cúp nghĩa là bạn đã hai lần trả lời đúng từ 80% số câu, cách nhau ít nhất {SO_NGAY_NGHI} ngày. XP và số ngày học không đổi ra cúp.
              Bạn làm bài ở nhà với bộ câu hỏi luyện tập, nên cúp không phải chứng chỉ.
            </p>
          </>
        )}
      </div>
    </main>
  );
}

/** Đạt lần một thì nửa dưới của cúp có màu, đủ hai lần thì cả cúp. */
function HinhCup({ cup, lon }: { cup: Cup; lon?: boolean }) {
  return <i className={styles.cup} data-phan={cup.trang === 'co' ? 'du' : cup.lan1 ? 'nua' : 'chua'} data-lon={lon || undefined} aria-hidden="true" />;
}

function ViecTiep({ cups, bai, hoSo, coPhien }: {
  cups: Cup[];
  bai: Record<string, BaiNut[]>;
  hoSo: Parameters<typeof viecCup>[2] | null;
  coPhien: boolean | null;
}) {
  if (coPhien === false) {
    return (
      <div className={styles.viec}>
        <p>Cúp gắn với tài khoản, vì hai lần làm cách nhau cả tuần. Bạn vẫn học và xem mọi bài khi chưa có tài khoản.</p>
        <div className={styles.hangNut}>
          <Link className={styles.nutChinh} href="/register">Tạo tài khoản</Link>
          <Link className={styles.nutNhe} href="/login">Đăng nhập</Link>
        </div>
      </div>
    );
  }
  const viec = hoSo && viecCup(cups, bai, hoSo);
  const co = cups.filter((c) => c.trang === 'co').length;
  const cho = cups.filter((c) => c.trang === 'cho').sort((a, b) => a.moTu!.localeCompare(b.moTu!))[0];
  if (!viec && !cho && !co) return null;
  return (
    <div className={styles.viec}>
      {viec && (
        <>
          <p data-vi={viec.vi.join(' ') || undefined}>{viec.lyDo}</p>
          <div className={styles.hangNut}>
            <a className={styles.nutChinh} href={viec.href}>{viec.nut}</a>
          </div>
        </>
      )}
      <p className={styles.nho}>
        {co}/{cups.length} cúp{cho && ` · Hẹn gần nhất: ${cho.ten}, từ ${chuNgay(cho.moTu!)}`}
      </p>
      {coPhien && <GhiChuKhach />}
    </div>
  );
}

function GhiChuKhach() {
  const [khach, setKhach] = useState(false);
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setKhach(taiKhoanCua(phienTrongMay()) === 'khach'));
    return () => window.cancelAnimationFrame(id);
  }, []);
  return khach ? (
    <p className={styles.nho}>
      Bạn đang dùng tài khoản khách. <Link href="/register">Tạo tài khoản</Link> để lần hẹn sau còn thấy lại cúp này.
    </p>
  ) : null;
}

function MotCup({ cup, bai, vung, coPhien, onNop, vuong, dauTrang }: {
  cup: Cup;
  bai: BaiNut[];
  vung: VungNut | undefined;
  coPhien: boolean | null;
  onNop: () => void;
  vuong: ReturnType<typeof baiVuong>;
  dauTrang: React.RefObject<HTMLHeadingElement | null>;
}) {
  /* Nộp xong thì trạng thái cúp đổi ngay ở máy chủ. Khối đề phải ở lại tới khi người học rời màn, không thì điểm và lời giải thích
     vừa hiện ra đã mất. */
  const [vuaNop, setVuaNop] = useState<1 | 2 | null>(null);
  const nopLan = (lan: 1 | 2) => () => {
    setVuaNop(lan);
    onNop();
  };
  const { lan1, lan2 } = cup;
  const buoc = [
    { ten: 'Lần một', xong: Boolean(lan1), chu: lan1 ? `Đạt ${lan1.diem}/${lan1.tong} ngày ${chuNgay(lan1.ngay)}` : `Bài kiểm tra cuối phần: đúng từ 80% số câu` },
    { ten: `Nghỉ ${SO_NGAY_NGHI} ngày`, xong: cup.trang === 'mo' || cup.trang === 'co' || cup.luot > 0,
      chu: cup.trang === 'cho' && !cup.luot ? `Tới hết ngày ${chuNgay(homTruoc(cup.moTu!))}` : 'Để xem còn nhớ hay chỉ vừa đọc xong' },
    { ten: 'Lần hai', xong: Boolean(lan2),
      chu: lan2 ? `Đạt ${lan2.diem}/${lan2.tong} ngày ${chuNgay(lan2.ngay)}`
        : cup.trang === 'cho' ? `Làm được từ ${chuNgay(cup.moTu!)}`
        : cup.trang === 'mo' ? 'Làm được ngay' : `${cup.soCau} câu khác, đúng từ ${cup.diemDat} câu` },
  ];
  const dangO = buoc.findIndex((b) => !b.xong);

  return (
    <>
      <a className={styles.ve} href="#ke">← Kệ cúp</a>
      <div className={styles.hai}>
        <div className={styles.cot}>
          <HinhCup cup={cup} lon />
          <div>
            <h1 ref={dauTrang} tabIndex={-1}>{cup.ten}</h1>
            <ol className={styles.buoc}>
              {buoc.map((b, i) => (
                <li key={b.ten} data-o={b.xong ? 'xong' : i === dangO ? 'dang' : undefined}>
                  <b>{b.ten}</b>
                  <span>{b.chu}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <div className={styles.lam}>
          {vuong.length > 0 && cup.trang !== 'co' && vuaNop === null && (
            <div className={styles.vuong} data-vi={vuong.flatMap((v) => v.vi).join(' ')}>
              <b>Sửa trước rồi hãy làm đề: mã ở đây chưa chạy đúng</b>
              <ul>
                {vuong.slice(0, 3).map(({ bai: b }) => (
                  <li key={khoaBai(b.khoa, b.code)}><a href={b.href}>{b.ten}</a></li>
                ))}
              </ul>
            </div>
          )}
          {coPhien === false ? (
            <div className={styles.viec}>
              <p>Cần có tài khoản để làm đề, vì hai lần làm cách nhau cả tuần.</p>
              <div className={styles.hangNut}>
                <Link className={styles.nutChinh} href="/register">Tạo tài khoản</Link>
                <Link className={styles.nutNhe} href="/login">Đăng nhập</Link>
              </div>
            </div>
          ) : cup.trang === 'chua' || vuaNop === 1 ? (
            <KiemTraPhan unit={cup.phan} vung={vung} coPhien={coPhien} onNop={nopLan(1)} bai={bai} />
          ) : cup.trang === 'mo' || vuaNop === 2 ? (
            <LanHai cup={cup} bai={bai} onNop={nopLan(2)} />
          ) : cup.trang === 'cho' ? (
            <div className={styles.viec}>
              <p>
                {cup.luot > 0 ? 'Lần hai vừa rồi chưa đạt. Lần một vẫn được giữ.' : 'Lần một đã xong. Giờ cứ học tiếp phần khác.'} Quay lại
                từ <b>{chuNgay(cup.moTu!)}</b> để làm {cup.soCau} câu không trùng với lần một.
              </p>
            </div>
          ) : (
            <div className={styles.viec}>
              <p>Bạn đạt cả hai lần, cách nhau ít nhất {SO_NGAY_NGHI} ngày. Cúp này ở lại với bạn.</p>
            </div>
          )}
          <details className={styles.bai}>
            <summary>{bai.length} bài của phần này</summary>
            <ul>
              {bai.map((b) => (
                <li key={b.code}><a href={b.href}>{b.no}. {b.ten}</a></li>
              ))}
            </ul>
          </details>
        </div>
      </div>
    </>
  );
}

const homTruoc = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
