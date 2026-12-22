"""TRẦN THAM CHIẾU: đoán tốt nhất có thể nếu biết đúng cách sinh người học giả.

Lấy một kho người học giả rất lớn, cho mỗi người trong kho một trọng số bằng khả năng người đó trả lời giống hệt người đang
xét, rồi lấy trung bình. Không đưa lên web: vừa nặng, vừa chỉ đúng khi thế giới thật giống hệt bộ sinh. Nó cho biết mô hình
nhỏ đã lấy được bao nhiêu phần của thông tin có trong câu trả lời.
"""
import numpy as np

from do_thi import MOC, DoThi


class Tran:
    ten = "Trần tham chiếu (biết bộ sinh)"

    def __init__(self, dt: DoThi, kho):
        self.dt, self.kho = dt, kho

    def khop(self, q):
        z = self.kho.nam_bai
        G = np.zeros((self.dt.L, self.dt.U), np.float32)
        G[np.arange(self.dt.L), self.dt.cum] = 1
        self.cum = (z @ G) / self.dt.so_bai
        return self

    def doan(self, q, doan_tl=0.225, truot_tl=0.115, doan_ma=0.04, truot_ma=0.175, qua=0.11, thieu=0.2):
        z = self.kho.nam_bai
        zm = z[:, [self.dt.so(m) for m in MOC.values()]]
        ra = np.zeros((q.n, self.dt.U))
        la = lambda p1, p0, zz: np.log(np.where(zz, p1, p0))
        for i in range(q.n):
            lw = np.zeros(len(z))
            for mt, p1, p0 in ((q.tl_dung, 1 - truot_tl, doan_tl), (q.tl_sai, truot_tl, 1 - doan_tl),
                               (q.ma_dung, 1 - truot_ma, doan_ma), (q.ma_sai, truot_ma, 1 - doan_ma),
                               (q.hoc_dung, 0.75, 0.3), (q.hoc_sai, 0.25, 0.7)):
                for l in np.where(mt[i])[0]:
                    lw += la(p1, p0, z[:, l])
            if q.khai.da_hoi[i]:
                for v in range(4):
                    lw += la(1 - thieu, qua, zm[:, v]) if q.khai.moc[i, v] else la(thieu, 1 - qua, zm[:, v])
                d = np.abs(self.kho.khai.nam - q.khai.nam[i])
                lw += np.where(self.kho.khai.nam == 0, -1.0, -0.7 * d)
            w = np.exp(lw - lw.max())
            ra[i] = w @ self.cum / w.sum()
        return ra
