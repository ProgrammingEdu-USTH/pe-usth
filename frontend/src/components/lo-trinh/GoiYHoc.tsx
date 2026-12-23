'use client';

import Link from 'next/link';

import { BUOC, type LoTrinh, type MaBuoc } from '@/lib/lo-trinh/cua-ban';
import { goiYTiep, moiChung, type CayBai, type KeHoach } from '@/lib/lo-trinh/ke-hoach';
import { baiTheoMa, nhacViVuong, type CauVuong, type Nhac } from '@/lib/lo-trinh/vuong';
import { khoaBai, type HoSo } from '@/lib/ho-so/kieu';

import rieng from './cua-ban.module.css';

/** Bước chưa có bài vừa sức thì học bằng gì: tập Quán Mây trước, rồi tới tài liệu ngoài. */
export function viecThay(m: MaBuoc): { ten: string; href: string; nut: string; ngoai: boolean } | null {
  const b = BUOC[m];
  if (b.choi?.[0]) return { ten: `Quán Mây: ${b.choi[0].ten}`, href: b.choi[0].href, nut: 'Vào Quán Mây', ngoai: false };
  if (b.doc?.[0]) return { ten: b.doc[0].ten, href: b.doc[0].href, nut: 'Mở tài liệu', ngoai: true };
  return null;
}

/**
 * Thẻ trả lời câu "giờ mình học gì": một bài, một câu vì sao, và đường khác nếu không thích. Câu vì sao chỉ nói thứ người
 * học nhìn thấy và sửa được ngay trên trang (thứ tự bước, phần đã khai biết, bài đã học). Khi lý do là một câu từng vướng thì
 * thẻ kể tên từng câu, bấm vào mở đúng câu đó.
 */
export default function GoiYHoc({
  l, cay, hs, kh, viKhaoSat, onBiet, onOn, onXong, onMo, onThemBuoc,
}: {
  l: LoTrinh;
  cay: CayBai;
  hs: HoSo;
  kh: KeHoach;
  /** Vì sao lộ trình đầu tiên ra như vậy, khi nó được dựng từ khảo sát. */
  viKhaoSat: readonly string[];
  onBiet: (ma: string) => void;
  /** Người học đã ôn chỗ từng vướng: thôi nhắc về những lần đó. */
  onOn: (n: Nhac) => void;
  onXong: (m: MaBuoc) => void;
  onMo: (m: MaBuoc) => void;
  onThemBuoc: () => void;
}) {
  const { chinh, khac: moiKhac } = goiYTiep(l, cay, hs, kh);
  if (!chinh) {
    return (
      <section className={rieng.goiY} aria-label="Bài nên học tiếp">
        <div className={rieng.goiYChu}>
          <h2>{l.thu.length ? 'Bạn đã đi hết lộ trình này' : 'Lộ trình đang trống'}</h2>
          <p>{l.thu.length ? 'Thêm một phần chưa chọn, hoặc thử cho bản vẽ hỏng xem hệ thống còn thiếu gì.' : 'Thêm vài bước để có bài học đầu tiên.'}</p>
        </div>
        <div className={rieng.goiYNut}>
          <button type="button" className={rieng.nutChinh} onClick={onThemBuoc}>Thêm bước</button>
        </div>
      </section>
    );
  }
  const bai = chinh.ma ? cay.bai[chinh.ma] : null, thay = bai ? null : viecThay(chinh.buoc);
  const { chinh: nhac, phu } = nhacViVuong(chinh.ma, cay, hs, kh, l.daOn, moiChung(l, hs)), baiOn = nhac && nhac.kieu !== 'dang-lam' ? baiTheoMa(nhac.ma, cay) : null, quayLai = nhac?.kieu === 'quay-lai', ngoaiLo = quayLai && !kh.nha[nhac!.ma], cua = (quayLai && kh.nha[nhac!.ma]) || chinh.buoc, buoc = `bước ${l.thu.indexOf(cua) + 1}: ${BUOC[cua].ten}`;
  /* Bài đã có link ở dòng nhắc thì khỏi mời lần nữa ở dòng "Hoặc". */
  const khac = moiKhac.filter((g) => !g.ma || (g.ma !== phu?.ma && g.ma !== phu?.nen));
  /* Mã chạy chưa đạt thì lý do gọi tên nó luôn; các câu còn lại xuống dòng "Xem lại". */
  const hong = nhac?.cau[0].maHong ? nhac.cau[0] : null, conXem = nhac?.cau.filter((c) => c !== hong) ?? [];
  /* Thua một đề ở Đấu trường không có nghĩa là bài học của đề đó đang dở: thường người học đã học xong bài ấy rồi. */
  const dangDo = !!nhac && (kh.tt[nhac.ma] === 'con' || (ngoaiLo && !hs.bai[khoaBai(baiOn!.khoa, nhac.ma)]?.xong)) && nhac.cau.some((c) => c.trongBai);
  /* Đấu trường là trang tĩnh, không thuộc bộ định tuyến của Next: dùng <a> thường. */
  const keTen = (cau: readonly CauVuong[]) => cau.map((c, i) => (
    <span key={c.id} data-vi={c.id}>{i > 0 && ', '}{!c.href ? c.ten : c.trongBai ? <Link href={c.href}>{c.ten}</Link> : <a href={c.href}>{c.ten}</a>}</span>
  ));
  const viSao = quayLai ? <>Bạn chưa làm được {keTen([hong!])} {hong!.trongBai ? 'của' : 'về'} bài này. {ngoaiLo ? 'Bài này nằm ngoài lộ trình, bỏ qua cũng được.' : 'Nên làm cho chạy đúng rồi hẵng học tiếp.'}</>
    : baiOn ? <>Bạn {hong ? <>chưa làm được {keTen([hong])} {hong.trongBai ? 'của' : 'về'} bài này</> : `vướng ${nhac!.cau.length} câu ngay lần đầu ở bài này`}, và bài kế tiếp “{bai!.ten}” cần tới nó.</>
    : nhac && !dangDo ? <>Bạn {hong ? <>chưa làm được {keTen([hong])}</> : `từng vướng ${nhac.cau.length} câu`} về bài này.</>
    : nhac ? <>Bạn đang học dở bài này và {hong ? <>chưa làm được {keTen([hong])}</> : `đã vướng ${nhac.cau.length} câu`}.</> : chinh.lyDo;
  const thuLai = (!baiOn || quayLai) && hong?.trongBai ? hong.href : null;
  const nut = bai ? (thuLai ? 'Thử lại' : nhac ? 'Học tiếp' : 'Vào học') : (thay?.nut ?? 'Xem bước này');
  return (
    <section className={rieng.goiY} aria-labelledby="lt-goi-y">
      <div className={rieng.goiYChu}>
        <small>{quayLai ? `${dangDo ? 'Bài bạn đang làm dở' : 'Nên quay lại bài này'} · ${ngoaiLo ? 'ngoài lộ trình' : buoc}` : baiOn ? 'Nên ôn lại trước khi học tiếp' : bai ? `Bài nên học tiếp · ${buoc}` : `Việc nên làm tiếp · ${buoc}`}</small>
        <h2 id="lt-goi-y">{baiOn?.ten ?? bai?.ten ?? thay?.ten ?? BUOC[chinh.buoc].ve}</h2>
        <p data-vi={(!nhac && chinh.vi.join(' ')) || undefined}><b>Vì sao:</b> {viSao}</p>
        {conXem.length > 0 && <p className={rieng.cauVuong}>Xem lại {keTen(conXem)}</p>}
        {phu && (
          <p className={rieng.cauVuong}>
            {phu.kieu === 'luu-y'
              ? <>Bạn từng vướng {keTen(phu.cau)} ở “{cay.bai[phu.ma].ten}”, phần mà bài này cần tới. </>
              : <>Bạn chưa làm được {keTen(phu.cau)}, phần <Link href={`${baiTheoMa(phu.ma, cay).href}&man=dau`}>{baiTheoMa(phu.ma, cay).ten}</Link>. {phu.kieu === 'ngoai' && 'Bài này nằm ngoài lộ trình, làm lại lúc nào cũng được. '}</>}
            {phu.nen && <>Phần đó cần <Link href={baiTheoMa(phu.nen, cay).href}>{baiTheoMa(phu.nen, cay).ten}</Link>, bài bạn chưa học. </>}
            <button type="button" onClick={() => onOn(phu)}>Mình xem rồi</button>
          </p>
        )}
        {!baiOn && chinh.thieu.length > 0 && (
          <p>Bài này có nhắc tới {chinh.thieu.slice(0, 2).map((x) => `“${cay.bai[x].ten}”`).join(' và ')}, phần bạn đã bỏ.</p>
        )}
        {viKhaoSat.map((c) => <p key={c}>{c}</p>)}
      </div>
      <div className={rieng.goiYNut}>
        {baiOn ? <Link className={rieng.nutChinh} href={thuLai ?? `${baiOn.href}&man=dau`}>{thuLai ? 'Thử lại' : 'Ôn lại'}</Link>
          : bai ? <Link className={rieng.nutChinh} href={thuLai ?? bai.href}>{nut}</Link>
            : thay ? <a className={rieng.nutChinh} href={thay.href} {...(thay.ngoai ? { target: '_blank', rel: 'noreferrer' } : {})}>{nut}</a>
              : <button type="button" className={rieng.nutChinh} onClick={() => onMo(chinh.buoc)}>{nut}</button>}
        {baiOn ? <button type="button" className={rieng.nut} onClick={() => onOn(nhac!)}>{quayLai ? 'Để sau' : 'Mình ôn rồi'}</button>
          : bai ? <button type="button" className={rieng.nut} onClick={() => onBiet(bai.code)}>Mình biết rồi</button>
            : <button type="button" className={rieng.nut} onClick={() => onXong(chinh.buoc)}>Mình làm xong rồi</button>}
      </div>
      {(baiOn || khac.length > 0) && (
        <p className={rieng.goiYKhac}>
          {baiOn ? <>Hoặc học luôn {bai ? <Link href={bai.href}>{bai.ten}</Link> : <button type="button" onClick={() => onMo(chinh.buoc)}>{BUOC[chinh.buoc].ten}</button>}</> : 'Hoặc '}
          {!baiOn && khac.map((g, i) => {
            const b = g.ma ? cay.bai[g.ma] : null;
            return (
              <span key={g.buoc}>
                {i > 0 && ' hoặc '}
                {b ? <Link href={b.href}>{b.ten}</Link> : <button type="button" onClick={() => onMo(g.buoc)}>{BUOC[g.buoc].ten}</button>}
              </span>
            );
          })}
        </p>
      )}
    </section>
  );
}
