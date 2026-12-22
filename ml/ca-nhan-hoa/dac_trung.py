"""Đổi hồ sơ của một người thành dữ kiện cho từng cụm bài.

Mỗi dữ kiện là một số có nghĩa đọc được, vì web phải nói lại với người học con số đó từ đâu ra. Bản TypeScript ở
`frontend/src/lib/ho-so/mo-hinh.ts` tính lại đúng các số này; `ket-qua/doi-chieu.json` là bộ đáp án để so hai bản.
"""
from __future__ import annotations

import numpy as np

from do_thi import MANG, MOC, DoThi
from nguoi_hoc_gia import Khai, QuanThe

TEN = (
    *(f"nen:{m}" for m in MANG),   # mức xuất phát của từng mảng
    "do_sau",                      # cụm này đứng sau bao nhiêu bài nền
    "nam_hoc",                     # 0 = năm 1 hoặc không khai, 1 = năm 4
    "khai_co",                     # việc đã khai làm được kéo theo bao nhiêu phần của cụm
    "khai_khong_trong",            # cụm nằm trong một việc KHÔNG được khai
    "khai_khong_tren",             # cụm cần tới một việc KHÔNG được khai
    "khai_khac",                   # có khai việc khác, dù không liên quan tới cụm này
    "khai_khong_viec_nao",         # có trả lời khảo sát mà không chọn việc nào
    "tu_ma_dung", "tu_ma_sai", "tu_tl_dung", "tu_tl_sai",          # bằng chứng ngay trong cụm
    "sau_ma_dung", "sau_tl_dung",  # làm đúng thứ CẦN tới cụm này
    "truoc_ma_sai", "truoc_tl_sai",  # làm sai thứ mà cụm này CẦN tới
    "mang_dung", "mang_sai",       # đúng, sai ở cụm khác cùng mảng, dù không có quan hệ học trước
    "ngoai_dung", "ngoai_sai",     # đúng, sai ở mảng khác
    "hoc_dung", "hoc_sai",         # phần của cụm đã học, đúng hoặc sai lần đầu
)


def bao_hoa(x):
    """Lần thứ hai thêm ít hơn lần đầu: 1 mục = 0,5; 2 mục = 0,75; 3 mục = 0,875."""
    return 1 - np.exp2(-x)


def dac_trung(q: QuanThe, dt: DoThi) -> np.ndarray:
    """n×U×F."""
    n, U = q.n, dt.U
    G = np.zeros((dt.L, U), np.float32)
    G[np.arange(dt.L), dt.cum] = 1
    x = np.zeros((n, U, len(TEN)), np.float32)
    dat = lambda ten, v: x.__setitem__((slice(None), slice(None), TEN.index(ten)), v)

    for u in range(U):
        x[:, u, dt.mang[u]] = 1
    dat("do_sau", np.broadcast_to(dt.sau_dau, (n, U)))
    dat("nam_hoc", np.maximum(q.khai.nam - 1, 0)[:, None] / 3)

    moc = [dt.so(m) for m in MOC.values()]
    trong = np.maximum(dt.sau[moc], G[moc] * 1.0)         # 4×U: việc này kéo theo bao nhiêu phần của cụm
    tren = dt.truoc[moc]                                   # 4×U: bao nhiêu phần của cụm cần tới việc này
    co, hoi = q.khai.moc.astype(np.float32), q.khai.da_hoi[:, None]
    khai_co = (co[:, :, None] * trong[None]).max(1)
    khong = (1 - co) * hoi
    dat("khai_co", khai_co)
    dat("khai_khong_trong", np.maximum((khong[:, :, None] * trong[None]).max(1) - khai_co, 0))
    dat("khai_khong_tren", (khong[:, :, None] * tren[None]).max(1))
    dat("khai_khong_viec_nao", (hoi & (q.khai.moc.sum(1, keepdims=True) == 0)).astype(np.float32))
    dat("khai_khac", bao_hoa(co.sum(1))[:, None] * (1 - khai_co))

    for ten, m in (("tu_ma_dung", q.ma_dung), ("tu_ma_sai", q.ma_sai), ("tu_tl_dung", q.tl_dung), ("tu_tl_sai", q.tl_sai)):
        dat(ten, bao_hoa(m @ G))
    # Bài đã học trên web cũng là bằng chứng cho phần nền và phần sau của nó, ngang một câu trả lời.
    tl_dung, tl_sai = q.tl_dung + q.hoc_dung, q.tl_sai + q.hoc_sai
    dat("sau_ma_dung", bao_hoa(q.ma_dung @ dt.sau))
    dat("sau_tl_dung", bao_hoa(tl_dung @ dt.sau))
    dat("truoc_ma_sai", bao_hoa(q.ma_sai @ dt.truoc))
    dat("truoc_tl_sai", bao_hoa(tl_sai @ dt.truoc))
    M = np.eye(len(MANG), dtype=np.float32)[dt.mang]     # U×6
    for duoi, m in (("dung", q.ma_dung + tl_dung), ("sai", q.ma_sai + tl_sai)):
        cum = m @ G
        theo_mang = cum @ M
        dat(f"mang_{duoi}", bao_hoa(theo_mang[:, dt.mang] - cum))
        dat(f"ngoai_{duoi}", bao_hoa(theo_mang.sum(1, keepdims=True) - theo_mang[:, dt.mang]))
    dat("hoc_dung", (q.hoc_dung @ G) / dt.so_bai)
    dat("hoc_sai", (q.hoc_sai @ G) / dt.so_bai)
    return x


def co_lam_dung(q: QuanThe, dt: DoThi) -> np.ndarray:
    """n×U: người này đã làm đúng ít nhất một mục ngay trong cụm, hoặc một mục cần tới cụm này."""
    G = np.zeros((dt.L, dt.U), np.float32)
    G[np.arange(dt.L), dt.cum] = 1
    return ((q.ma_dung + q.tl_dung + q.hoc_dung) @ (G + (dt.sau >= 0.5))) > 0


def nhan(q: QuanThe, dt: DoThi) -> tuple[np.ndarray, np.ndarray]:
    """(tỉ lệ bài đã nắm, số bài) của từng cụm, chỉ tính bài CHƯA có kết quả trực tiếp."""
    G = np.zeros((dt.L, dt.U), np.float32)
    G[np.arange(dt.L), dt.cum] = 1
    con = chua_biet_truc_tiep(q)
    so = con @ G
    return np.divide((q.nam_bai * con) @ G, so, out=np.zeros_like(so), where=so > 0), so


def chua_biet_truc_tiep(q: QuanThe) -> np.ndarray:
    return ((q.ma_dung + q.ma_sai + q.tl_dung + q.tl_sai + q.hoc_dung + q.hoc_sai) == 0).astype(np.float32)


def khai_rong(n: int) -> Khai:
    return Khai(np.zeros(n, bool), np.zeros(n, int), np.zeros((n, len(MOC)), bool), np.zeros(n, int))
