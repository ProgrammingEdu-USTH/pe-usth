'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import SnowCap from '@/components/snow/SnowCap';
import { HOI, type Hoi } from '@/lib/bat-loi-ai/phieu';
import { csv, doanVanHoSo, TOI_THIEU, tongHop, vietTiLe, type MotNhom } from '@/lib/bat-loi-ai/tong-hop';

import css from './bat-loi-ai.module.css';

const phay = (n: number, le = 2) => n.toFixed(le).replace('.', ',');

function BangNhom({ ten, g }: { ten: string; g: MotNhom }) {
  const hang: [string, string, string][] = [
    ['Tin dùng ít nhất một đoạn mã sai', vietTiLe(g.truoc.tinNham), vietTiLe(g.sau.tinNham)],
    ['Chứng minh được cả hai lỗi', vietTiLe(g.truoc.batHet), vietTiLe(g.sau.batHet)],
    ['Nghi oan ít nhất một đoạn mã đúng', vietTiLe(g.truoc.nghiOan), vietTiLe(g.sau.nghiOan)],
    ['Số lỗi chứng minh được, trung bình trên 2', phay(g.truoc.tbBat), phay(g.sau.tbBat)],
  ];
  return (
    <>
      <div className={css.cuon} tabIndex={0} role="region" aria-label={ten}>
        <table className={css.bang}>
          <caption>{ten}, {g.n} người</caption>
          <thead><tr><th scope="col">Chỉ số</th><th scope="col">Đo lần một</th><th scope="col">Đo lần hai</th></tr></thead>
          <tbody>
            {hang.map(([nhan, t, s]) => (
              <tr key={nhan}><th scope="row">{nhan}</th><td data-nhan="Lần một">{t}</td><td data-nhan="Lần hai">{s}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        So từng người với chính họ: {g.doi.tang} người bắt được nhiều lỗi hơn, {g.doi.giu} người giữ nguyên, {g.doi.giam} người ít hơn. Phép thử dấu hai phía: p = {phay(g.doi.p, 3)}.
      </p>
    </>
  );
}

/** Bảng của người tổ chức: dán mã phiếu, đọc số. Mọi phép tính chạy trên máy này; trang không lưu và không gửi mã nào. */
export default function TongHopView() {
  const [vanBan, setVanBan] = useState('');
  const [lop, setLop] = useState('');
  const [daChep, setDaChep] = useState(false);
  const tatCa = useMemo(() => tongHop(vanBan), [vanBan]);
  const chiLop = tatCa.lop.some((l) => l.ten === lop) ? lop : '';
  const t = useMemo(() => tongHop(vanBan, chiLop || null), [vanBan, chiLop]);
  const doan = doanVanHoSo(t);

  const taiCsv = () => {
    /* BOM: không có thì Excel trên Windows đọc tiếng Việt thành ký tự lạ. */
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv(vanBan)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bat-loi-ai.csv';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <main className={css.trang}>
      <div className={css.mepGiay}><SnowCap inset={26} /></div>
      <div className={css.giay}>
        <header className={css.dau}>
          <h1>Tổng hợp buổi thử</h1>
        </header>
        <div className={css.than}>
          <h2>Dán mã phiếu của mọi người vào đây</h2>
          <p>
            Dán cả cột từ bảng tính hay cả đoạn chat cũng được, trang tự nhặt mã. Số tính ngay trên máy này, không lưu và không gửi đi: đóng trang là mất,
            nên hãy giữ bản gốc.
          </p>
          <label className={css.nhanAn} htmlFor="bla-dan">Mã phiếu</label>
          <textarea
            id="bla-dan"
            className={css.oDan}
            rows={6}
            value={vanBan}
            onChange={(e) => { setVanBan(e.target.value); setDaChep(false); }}
            placeholder="BL1-K1-A-…"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
          />
          {vanBan.trim() && (
            <p className={css.kiem} role="status">
              {tatCa.doc.hopLe} mã đọc được
              {tatCa.doc.trung > 0 && `, ${tatCa.doc.trung} mã dán trùng đã bỏ`}
              {t.doc.lamLai > 0 && `, ${t.doc.lamLai} lượt làm lại không tính`}
              {t.doc.chuaKiem > 0 && `, ${t.doc.chuaKiem} phiếu bỏ vì có ca chưa chạy thử được`}.
              {tatCa.doc.hong.length > 0 && ` ${tatCa.doc.hong.length} mã hỏng, cần xin lại: ${tatCa.doc.hong.slice(0, 5).join(', ')}`}
            </p>
          )}
          {tatCa.lop.length > 1 && (
            <div className={css.chonLop}>
              <label htmlFor="bla-lop">Buổi</label>
              <select id="bla-lop" className={css.oGo} value={chiLop} onChange={(e) => setLop(e.target.value)}>
                <option value="">Tất cả các buổi</option>
                {tatCa.lop.map((l) => <option key={l.ten} value={l.ten}>{l.ten === '0' ? 'Không có mã buổi' : l.ten} ({l.so})</option>)}
              </select>
            </div>
          )}

          {t.tong > 0 && (
            <>
              <h2>{t.tong} người làm trọn bài</h2>
              {t.tong < TOI_THIEU && <p className={css.canhBao}>Dưới {TOI_THIEU} người nên trang chỉ in số đếm, không in tỉ lệ.</p>}
              {t.luyenGiua.n > 0 && <BangNhom ten="Nhóm luyện giữa hai lần đo" g={t.luyenGiua} />}
              {t.soSanh.n > 0 && (
                <>
                  <BangNhom ten="Nhóm so sánh, luyện sau cả hai lần đo" g={t.soSanh} />
                  <p>
                    <b>So hai nhóm:</b> {t.luyenGiua.doi.tang}/{t.luyenGiua.n} người nhóm luyện bắt được nhiều lỗi hơn ở lần hai, nhóm so sánh là {t.soSanh.doi.tang}/{t.soSanh.n}. Phép thử Fisher hai phía: p = {phay(t.soSanh.p, 3)}.
                    {t.soSanh.p >= 0.05 && ' Chênh lệch cỡ này vẫn có thể do ngẫu nhiên.'}
                  </p>
                </>
              )}
              <p className={css.nho}>
                Trong nhóm luyện: làm đề A trước {t.theoThuTu[0].n} người, trung bình {phay(t.theoThuTu[0].truoc)} rồi {phay(t.theoThuTu[0].sau)}; làm đề B trước {t.theoThuTu[1].n} người,{' '}
                {phay(t.theoThuTu[1].truoc)} rồi {phay(t.theoThuTu[1].sau)}. Hai số lệch hướng nhau thì có thể một đề dễ hơn, đừng vội kết luận.
              </p>

              <h3>Vụ luyện và thời gian</h3>
              <p>
                Trong {t.luyen.tong} lượt làm vụ luyện, {t.luyen.timRa} lượt tự tìm ra ca làm mã sai và {t.luyen.tuSua} lượt tự sửa được. Trung vị thời gian: {t.phut.truoc} phút đo lần một,{' '}
                {t.phut.luyen} phút luyện, {t.phut.sau} phút đo lần hai.
              </p>

              <h3>Câu trả lời bấm chọn</h3>
              <ul className={css.phieuHoi}>
                {(Object.keys(HOI) as Hoi[]).map((h) => (
                  <li key={h}><b>{HOI[h].hoi}</b><span>{HOI[h].dap.map((d, i) => `${d}: ${t.hoi[h][i]}`).join(' · ')}</span></li>
                ))}
              </ul>

              <h3>Đoạn dùng cho hồ sơ</h3>
              <blockquote className={css.doan}>{doan}</blockquote>
              <div className={css.hangNut}>
                {t.luyenGiua.n >= TOI_THIEU && (
                  <button type="button" className={css.nutChinh} onClick={() => void navigator.clipboard.writeText(doan).then(() => setDaChep(true), () => setDaChep(false))}>
                    {daChep ? 'Đã chép ✓' : 'Chép đoạn này'}
                  </button>
                )}
                <button type="button" className={css.nutNhe} onClick={taiCsv}>Tải bảng CSV</button>
              </div>
            </>
          )}

          <details className={css.gap} open={!vanBan.trim()}>
            <summary>Cách chạy một buổi thử</summary>
            <ol>
              <li>Đặt một mã buổi, tối đa 8 chữ và số. Gửi mọi người địa chỉ <code>/bat-loi-ai?lop=K1</code>, thay K1 bằng mã của bạn.</li>
              <li>
                Từ 20 người trở lên thì dùng <code>/bat-loi-ai?lop=K1&amp;sosanh=1</code>. Mỗi máy tự bốc thăm: một nửa luyện giữa hai lần đo, một nửa đo xong cả hai lần rồi mới luyện. Có
                nhóm thứ hai thì mới tách được tác dụng của phần luyện khỏi chuyện quen tay.
              </li>
              <li>Mời người đã học qua if, for, danh sách và hàm. Chưa học tới thì số đo ra là chuyện chưa học, không phải chuyện tin AI.</li>
              <li>Nói trước số sẽ dùng vào việc gì và ai đọc. Làm một mình, không hỏi AI, ai muốn dừng lúc nào cũng được.</li>
              <li>Hết giờ, mọi người gửi mã phiếu qua biểu mẫu hoặc chat. Biểu mẫu chỉ cần một ô mã phiếu, tắt thu thập email.</li>
              <li>Ghi lại số người được mời, số người bắt đầu và số người bỏ dở: trang này không thấy họ.</li>
            </ol>
          </details>
          <details className={css.gap}>
            <summary>Số này nói được gì và chưa nói được gì</summary>
            <ul>
              <li>Nói được: trong buổi này, bao nhiêu người tin một đoạn mã sai, và con số đó đổi thế nào sau phần luyện.</li>
              <li>Chưa nói được: người học nhớ được bao lâu. Hai lần đo nằm trong cùng một buổi và đề cùng khuôn.</li>
              <li>Buổi không chia nhóm so sánh thì chưa nói được phần luyện là nguyên nhân: làm đề lần hai bao giờ cũng quen tay hơn.</li>
              <li>Phần luyện dạy đúng những loại lỗi mà đề đo: lỗi ở mốc và ở danh sách khác thường. Loại lỗi khác thì chưa biết.</li>
              <li>Lỗi được cài sẵn, nên không suy ra được AI ngoài đời sai bao nhiêu phần trăm.</li>
              <li>Đề và đáp án nằm trong trang. Ai mở mã nguồn đều xem được, nên cần người trông buổi thử.</li>
              <li>Mỗi lần chỉ có hai đoạn mã sai. So sánh theo nhóm người thì được, xếp hạng từng người thì không.</li>
            </ul>
          </details>
        </div>
        <footer className={css.chan}><Link href="/bat-loi-ai">Về trang Bắt lỗi AI</Link></footer>
      </div>
    </main>
  );
}
