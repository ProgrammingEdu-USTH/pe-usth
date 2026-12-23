'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { apiFetch } from '@/lib/api';
import { docDe, docKetQua, goiDapAn, thongDiepLoi, type DeOn, type KetQuaCham } from '@/lib/review-quiz';

async function goi(path: string, init?: RequestInit): Promise<{ ok: boolean; body: unknown; loi: string }> {
  try {
    const res = await apiFetch(path, init);
    const body: unknown = await res.json().catch(() => null);
    return res.ok ? { ok: true, body, loi: '' } : { ok: false, body, loi: thongDiepLoi(body, res.status) };
  } catch {
    return { ok: false, body: null, loi: 'Không nối được máy chủ. Kiểm tra mạng rồi thử lại.' };
  }
}

/**
 * Một đề của một phần: lấy ở máy chủ, chọn đáp án, nộp cho máy chủ chấm. Bài kiểm tra cuối phần và đề lần hai của cúp đi
 * chung đường này, chỉ khác địa chỉ phát đề.
 */
export function useDe(duongPhat: string, onNop: () => void) {
  const [de, setDe] = useState<DeOn | null>(null);
  const [diemDat, setDiemDat] = useState(0);
  const [chon, setChon] = useState<Array<number | null>>([]);
  const [ketQua, setKetQua] = useState<KetQuaCham | null>(null);
  const [dangGoi, setDangGoi] = useState(false);
  const [loi, setLoi] = useState('');

  /* Chấm xong thì mỗi câu dài thêm một dòng giải thích, đẩy điểm ở cuối đề ra ngoài màn: nút Nộp trông như không ăn.
     Không dùng `keoVaoMan`: nó cuộn cả trang, còn ở bản đồ lộ trình đề nằm trong một ngăn cuộn riêng. */
  const khoiDiem = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ketQua) khoiDiem.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [ketQua]);

  const phat = useCallback(async () => {
    setDangGoi(true);
    setLoi('');
    const r = await goi(duongPhat, { method: 'POST' });
    setDangGoi(false);
    if (!r.ok) return setLoi(r.loi);
    const d = docDe(r.body);
    const dat = (r.body as { pass_mark?: unknown } | null)?.pass_mark;
    if (!d || typeof dat !== 'number') return setLoi('Máy chủ trả về một đề không đọc được. Thử lại sau.');
    setDe(d);
    setDiemDat(dat);
    setChon(d.cauHoi.map(() => null));
    setKetQua(null);
  }, [duongPhat]);

  const nop = useCallback(async () => {
    if (!de) return;
    setDangGoi(true);
    setLoi('');
    const r = await goi(`/api/quizzes/${de.quizId}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers: goiDapAn(chon, de.cauHoi.length) }),
    });
    setDangGoi(false);
    if (!r.ok) return setLoi(r.loi);
    const kq = docKetQua(r.body);
    if (!kq) return setLoi('Đã nộp nhưng không đọc được kết quả. Tải lại trang để xem lại.');
    setKetQua(kq);
    onNop();
  }, [chon, de, onNop]);

  const chonDapAn = useCallback((i: number, j: number) => setChon((truoc) => truoc.map((c, k) => (k === i ? j : c))), []);
  const dong = useCallback(() => {
    setDe(null);
    setKetQua(null);
  }, []);

  return { de, diemDat, chon, chonDapAn, ketQua, khoiDiem, dat: ketQua !== null && ketQua.diem >= diemDat, dangGoi, loi, phat, nop, dong };
}
