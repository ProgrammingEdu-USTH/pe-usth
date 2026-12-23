'use client';

import Link from 'next/link';
import { useState } from 'react';

import { CAU, cacCau, chuTraLoi, conCauHoi, KHAO_SAT_TRONG, type BuocHoi } from '@/lib/ho-so/cau-khao-sat';
import { baiTuanNay, type Duong } from '@/lib/ho-so/duong-hoc';
import type { HoiNhanh } from '@/lib/ho-so/hoi-nhanh';
import type { BaiRef, HoSo } from '@/lib/ho-so/kieu';
import { baiDaChoThay, mocDaHoi } from '@/lib/ho-so/thang';
import { goiYThem } from '@/lib/ho-so/ung-vien';

import css from './ho-so.module.css';

const HIEN_TUAN = 3;

export type NoiLuu = 'may' | 'khach' | 'tai-khoan';
const CHU_NOI_LUU: Record<NoiLuu, string> = {
  may: 'Câu trả lời đang nằm trên máy này.',
  khach: 'Câu trả lời đang nằm trên máy này. Khi bạn tạo tài khoản, chúng đi theo bạn.',
  'tai-khoan': 'Câu trả lời đã lưu vào tài khoản của bạn.',
};

export default function KetQuaView({ hoSo, hoi, duong, tenBai, noiLuu, onSua, onHoiThem, onTuDau, onTatGoiY, onTaiVe, onXoa }: {
  hoSo: HoSo;
  hoi: HoiNhanh;
  duong: Duong;
  /** Bảng tên bài nạp sau khi trang đã vẽ; chưa về thì null. */
  tenBai: typeof import('@/lib/ho-so/ten-bai') | null;
  noiLuu: NoiLuu;
  onSua: (b: BuocHoi) => void;
  onHoiThem: (lamLai: boolean) => void;
  onTuDau: (tuDau: boolean) => void;
  onTatGoiY: (tat: boolean) => void;
  onTaiVe: () => void;
  onXoa: () => void;
}) {
  const [hoiXoa, setHoiXoa] = useState(false);
  const [hoiLai, setHoiLai] = useState(false);
  if (!tenBai) return <><h2 tabIndex={-1}>Đang tìm chỗ bắt đầu…</h2></>;

  const ks = hoSo.khaoSat ?? KHAO_SAT_TRONG;
  const { tiep } = duong;
  const bai = (b: BaiRef) => tenBai.thongTinBai(b);
  const chinh = tiep.bai && bai(tiep.bai);
  const ke = tiep.ke && bai(tiep.ke);
  const daXong = duong.phan.some((p) => p.bai.some((b) => b.o === 'xong'));
  const mo = tiep.loai === 'on-lai' ? 'Nên ôn lại' : tiep.loai === 'quay-lai' ? 'Nên quay lại' : daXong ? 'Học tiếp' : 'Bắt đầu từ';
  const tuan = hoSo.tatGoiY ? null : baiTuanNay(hoSo);
  const them = hoSo.tatGoiY ? [] : goiYThem(hoSo, new Set(duong.phan.flatMap((p) => p.bai.map((b) => b.ma))), { tenBai: tenBai.tenBai });
  const moc = mocDaHoi(hoSo);
  const xong = Object.values(hoSo.bai).filter((b) => b!.xong).length;
  const lanLam = hoSo.bangChung.filter((b) => b.nguon !== 'hoi-nhanh').length;

  return (
    <>
      <h2 tabIndex={-1}>{chinh ? <><small>{mo}</small>{chinh.ten}</> : 'Bạn đã học hết lộ trình này'}</h2>
      <p>{hoSo.tatGoiY ? 'Bạn đang tắt gợi ý, nên đây là bài kế tiếp của đường chung.' : tiep.lyDo}</p>
      {duong.duPhong && ks.career_target && <p>Mục tiêu này chưa có lộ trình riêng. Bạn đang đi đường chung: Python trước, rồi mỗi mảng một phần.</p>}
      <div className={css.hangNut}>
        {chinh && <Link className={css.nutChinh} href={chinh.href}>Vào bài này</Link>}
        {ke && <Link className={css.nutNhe} href={ke.href}>Học tiếp: {ke.ten}</Link>}
        {tiep.truocDo > 0 && <button type="button" className={css.nutNhe} onClick={() => onTuDau(true)}>Học từ bài 1</button>}
        {hoSo.tuDau && baiDaChoThay(hoSo).size > 0 && <button type="button" className={css.nutNhe} onClick={() => onTuDau(false)}>Bắt đầu từ chỗ PE gợi ý</button>}
      </div>
      {tiep.truocDo > 0 && <p className={css.nho}>{tiep.truocDo} bài phía trước vẫn nằm trong lộ trình. Lúc nào cần thì mở ra học.</p>}

      {tuan && tuan.bai.length > 1 && (
        <section>
          <h3>Tuần này, khoảng {tuan.phut} phút</h3>
          <ol className={css.tuan}>
            {tuan.bai.slice(0, HIEN_TUAN).map((b) => {
              const t = bai(b);
              return t && <li key={b.ma}><Link href={t.href}>{t.ten}</Link></li>;
            })}
          </ol>
          {tuan.bai.length > HIEN_TUAN && <p className={css.nho}>và {tuan.bai.length - HIEN_TUAN} bài nữa.</p>}
        </section>
      )}

      {them.length > 0 && (
        <section>
          <h3>Thử thêm khi muốn đổi không khí</h3>
          <ul className={css.them}>
            {them.map((g) => <li key={g.id}><a href={g.muc.duong(ks.interest)}>{g.muc.ten}</a><span>{g.lyDo}</span></li>)}
          </ul>
        </section>
      )}

      {!hoSo.tatGoiY && conCauHoi(ks, hoi.tra, true) && (
        <section>
          <h3>{moc.length ? 'Muốn PE hỏi thêm?' : 'Đã biết một phần rồi?'}</h3>
          <p>Mỗi câu là một đoạn mã hoặc một bảng nhỏ, bạn gõ kết quả. Trả lời đúng thì chỗ bắt đầu có thể dời lên.</p>
          <button type="button" className={css.nutNhe} onClick={() => onHoiThem(false)}>Trả lời vài câu ngắn</button>
        </section>
      )}

      <details className={css.biet}>
        <summary>PE biết gì về bạn</summary>
        <dl>
          {cacCau(ks).map((b) => (
            <div key={b}>
              <dt>{CAU[b].ten}</dt>
              <dd>{chuTraLoi(b, ks) ?? <em>chưa trả lời</em>}</dd>
              <button type="button" className={css.nutChu} aria-label={`Sửa ${CAU[b].ten.toLocaleLowerCase('vi')}`} onClick={() => onSua(b)}>Sửa</button>
            </div>
          ))}
          {moc.length > 0 && (
            <div>
              <dt>Câu hỏi ngắn</dt>
              <dd>
                <ul>
                  {moc.map((m) => <li key={m.moc.ma}>{m.thang.ten}, {m.moc.ten}: {!m.dat ? (hoi.tra.some((t) => t.ma === m.moc.ma && t.dung === null) ? 'chưa học' : 'chưa đúng') : m.coSai ? 'đúng ở lần hai' : 'đúng'}</li>)}
                </ul>
              </dd>
              <button type="button" className={css.nutChu} aria-label="Hỏi lại từ đầu các câu hỏi ngắn" onClick={() => setHoiLai(true)}>Hỏi lại</button>
            </div>
          )}
          {hoiLai && (
            <div className={css.chuaDung} role="alert">
              <p>Hỏi lại từ đầu thì kết quả câu hỏi ngắn lần trước bị xoá.</p>
              <div className={css.hangNut}>
                <button type="button" className={css.nutNhe} onClick={() => onHoiThem(true)}>Hỏi lại từ đầu</button>
                <button type="button" className={css.nutNhe} onClick={() => setHoiLai(false)}>Giữ kết quả cũ</button>
              </div>
            </div>
          )}
          <div>
            <dt>Bạn đã làm</dt>
            <dd>{xong || lanLam ? `${xong} bài đã học, ${lanLam} câu và bài tập đã làm` : 'chưa có gì'}</dd>
          </div>
        </dl>
        <p className={css.nho}>
          {noiLuu === 'tai-khoan' && moc.length > 0 ? 'Khảo sát đã lưu vào tài khoản của bạn. Kết quả câu hỏi ngắn chỉ nằm trên máy này.' : CHU_NOI_LUU[noiLuu]} {noiLuu === 'khach' && <Link href="/register">Tạo tài khoản</Link>}
        </p>
        <div className={css.hangNut}>
          <button type="button" className={css.nutNhe} aria-pressed={hoSo.tatGoiY} onClick={() => onTatGoiY(!hoSo.tatGoiY)}>{hoSo.tatGoiY ? 'Bật lại gợi ý' : 'Tắt gợi ý'}</button>
          <button type="button" className={css.nutNhe} onClick={onTaiVe}>Tải về máy</button>
          {!hoiXoa && <button type="button" className={css.nutNhe} onClick={() => setHoiXoa(true)}>Xoá câu trả lời</button>}
        </div>
        {hoiXoa && (
          <div className={css.chuaDung} role="alert">
            <p>
              Xoá câu trả lời khảo sát và câu hỏi ngắn? Bài đã học giữ nguyên.
              {noiLuu === 'tai-khoan' && ' Trên máy chủ, PE thôi dùng bản cũ, nhưng bản đó còn trong lịch sử cho tới khi nhóm xoá tay.'}
            </p>
            <div className={css.hangNut}>
              <button type="button" className={css.nutNhe} onClick={() => { setHoiXoa(false); onXoa(); }}>Xoá</button>
              <button type="button" className={css.nutNhe} onClick={() => setHoiXoa(false)}>Giữ lại</button>
            </div>
          </div>
        )}
      </details>
      <p className={css.nho}>PE tự tính gợi ý này từ khảo sát, câu trả lời và bài bạn làm. Nó có thể sai, và không phải điểm số.</p>
    </>
  );
}
