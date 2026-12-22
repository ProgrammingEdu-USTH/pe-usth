"""MÔ HÌNH VÒNG 2: kho người học mẫu.

Giữ sẵn K người học mẫu, mỗi người là một dãy 68 cụm "nắm hay chưa". Khi một người thật khai khảo sát và trả lời vài câu, mỗi
người mẫu nhận một trọng số: khả năng người mẫu đó khai và trả lời giống hệt. Con số "đã nắm cụm này chưa" là phần trọng số
của những người mẫu nắm cụm đó. Đây là suy luận Bayes trên một phân phối tiên nghiệm dạng danh sách.

Vì sao đổi từ hồi quy logistic của vòng 1: cùng một câu trả lời đúng nói những điều khác nhau tuỳ người đó đã khai gì và đúng gì
trước đó. Cộng dồn từng dữ kiện không giữ được điều này; so với cả con người thì giữ được.

Khi có dữ liệu thật: trọng số tiên nghiệm của từng người mẫu và bốn tỉ lệ đoán trúng, trượt tay được chỉnh lại
(`cap_nhat.py`), còn mã trong trình duyệt giữ nguyên.
"""
from __future__ import annotations

import numpy as np

from dac_trung import co_lam_dung
from do_thi import MOC, DoThi
from nguoi_hoc_gia import MUC_TIEU, QuanThe

LOAI = ("ma", "tl", "hoc")  # tự gõ kết quả hoặc chạy mã · chọn đáp án · kết quả lần đầu khi học bài
ESS_TOI_THIEU = 40          # ít hơn chừng này người mẫu "đỡ" cho kết luận thì làm phẳng trọng số, đừng nói chắc


class KhoMau:
    ten = "Kho người mẫu"

    def __init__(self, dt: DoThi, K=4000, ten: str | None = None):
        self.dt, self.K, self.ten = dt, K, ten or self.ten
        self.G = np.zeros((dt.L, dt.U), np.float32)
        self.G[np.arange(dt.L), dt.cum] = 1
        self.moc = [dt.cum[dt.so(m)] for m in MOC.values()]

    def khop(self, q: QuanThe, kho: QuanThe | None = None):
        """`kho`: nguồn người mẫu (chưa trả lời gì). `q`: hồ sơ có câu trả lời, để học tỉ lệ đúng khi nắm và khi chưa."""
        kho = q if kho is None else kho
        rng = np.random.default_rng(0)
        i = rng.choice(kho.n, min(self.K, kho.n), replace=False)
        ti_le = (kho.nam_bai[i] @ self.G) / self.dt.so_bai
        # Người giống hệt nhau (nhiều nhất là người chưa biết gì) gộp làm một, giữ số lần gặp.
        day = np.column_stack([ti_le >= 0.5, np.maximum(kho.khai.nam[i], 1)])
        day, self.so_lan = np.unique(day, axis=0, return_counts=True)
        self.mau, self.nam = day[:, :-1].astype(bool), day[:, -1]
        self.log_tn = np.log(self.so_lan / self.so_lan.sum())
        tl_q = (q.nam_bai @ self.G) / self.dt.so_bai
        k = tl_q >= 0.5
        # Nắm cụm thì nắm trung bình bao nhiêu phần bài trong cụm; chưa nắm cụm thì còn nắm lẻ bao nhiêu.
        self.bai_khi = np.array([tl_q[~k].mean(), tl_q[k].mean()])
        ky = k[:, self.dt.cum]
        self.p_dung = {}
        for ten in LOAI:
            d, s = getattr(q, f"{ten}_dung"), getattr(q, f"{ten}_sai")
            self.p_dung[ten] = np.array([((d * m).sum() + 1) / (((d + s) * m).sum() + 2) for m in (~ky, ky)])
        hoi = q.khai.da_hoi
        self.p_khai = np.array([[(q.khai.moc[hoi, v] * m).sum() / max(m.sum(), 1) for m in (~k[hoi, c], k[hoi, c])]
                                for v, c in enumerate(self.moc)])
        return self

    LECH_NAM = 0.7  # mỗi năm học lệch nhau trừ bao nhiêu log-khả năng

    def log_kha_nang(self, q: QuanThe) -> np.ndarray:
        """n×K."""
        mau = self.mau.astype(np.float32)
        ll = np.zeros((q.n, len(mau)))
        for ten in LOAI:
            p0, p1 = self.p_dung[ten]
            for m, a0, a1 in ((getattr(q, f"{ten}_dung"), p0, p1), (getattr(q, f"{ten}_sai"), 1 - p0, 1 - p1)):
                e = m @ self.G
                ll += e.sum(1, keepdims=True) * np.log(a0) + (e @ mau.T) * (np.log(a1) - np.log(a0))
        hoi = q.khai.da_hoi[:, None]
        for v, c in enumerate(self.moc):
            p = self.p_khai[v][self.mau[:, c].astype(int)]
            ll += hoi * np.where(q.khai.moc[:, v][:, None], np.log(p)[None], np.log(1 - p)[None])
        ll -= (q.khai.nam > 0)[:, None] * self.LECH_NAM * np.abs(q.khai.nam[:, None] - self.nam[None])
        return ll

    def trong_so(self, q: QuanThe) -> np.ndarray:
        """n×K, mỗi hàng cộng lại bằng 1. Quá ít người mẫu giống thì làm phẳng dần cho tới khi đủ ESS_TOI_THIEU."""
        ll = self.log_kha_nang(q)
        ra = np.zeros_like(ll)
        con, mu = np.arange(q.n), 1.0
        while len(con):
            w = self.log_tn + mu * ll[con]
            w = np.exp(w - w.max(1, keepdims=True))
            w /= w.sum(1, keepdims=True)
            ra[con] = w
            it = 1 / (w ** 2 / self.so_lan).sum(1) < ESS_TOI_THIEU
            if mu < 0.05:
                break
            con, mu = con[it], mu * 0.8
        return ra

    def cum(self, q):
        return self.trong_so(q) @ self.mau

    def doan(self, q):
        """Xác suất nắm MỘT BÀI chưa có kết quả trong cụm."""
        p = self.cum(q)
        return self.bai_khi[0] + (self.bai_khi[1] - self.bai_khi[0]) * p

    def bo_qua(self, q, gia=3.0):
        """Hai khoá: con số đủ cao VÀ đã có một câu làm đúng đỡ cho cụm đó. Điểm hoà vốn của tỉ lệ 3:1 là 0,75; đặt 0,8 để chừa
        chỗ cho việc người thật khác người mẫu."""
        return (self.doan(q) > min(gia / (gia + 1) + 0.05, 0.95)) & co_lam_dung(q, self.dt)

    def chon_cau(self, q: QuanThe, dd, da_hoi, so_bai, kieu="ma", tieu_chi="chi_phi", gia=3.0) -> np.ndarray:
        """Cụm nên hỏi tiếp: câu trả lời, dù đúng hay sai, làm giảm chi phí mong đợi trên lộ trình nhiều nhất."""
        W, X = self.trong_so(q), self.mau.astype(np.float64)
        a, b = self.bai_khi[0], self.bai_khi[1] - self.bai_khi[0]
        r0, r1 = self.p_dung[kieu]
        phat = {"chi_phi": lambda p: np.minimum(gia * (1 - p), p), "phuong_sai": lambda p: p * (1 - p)}[tieu_chi]
        ra = np.full(q.n, -1)
        for m in np.unique(q.khai.muc_tieu):
            hang = np.where(q.khai.muc_tieu == m)[0]
            u = np.where(dd[hang[0]] >= 0)[0]
            Xu = X[:, u]
            sb = so_bai[hang[0], u]
            for i in hang:
                con = ~da_hoi[i, u]
                if not con.any():
                    continue
                M = (Xu * W[i][:, None]).T @ Xu          # P(nắm u VÀ nắm v)
                p = np.diag(M)
                loi = np.zeros(len(u))
                for s0, s1 in ((r0, r1), (1 - r0, 1 - r1)):
                    tong = s0 + (s1 - s0) * p              # P(trả lời thế này) theo từng câu ứng viên
                    sau = (s0 * p[None] + (s1 - s0) * M) / tong[:, None]
                    loi += tong * (phat(a + b * sau) * sb).sum(1)
                loi[~con] = np.inf
                ra[i] = u[np.argmin(loi)]
        return ra
