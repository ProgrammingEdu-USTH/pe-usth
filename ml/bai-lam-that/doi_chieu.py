"""Tính lại bảng bằng một bản viết khác: chỉ thư viện chuẩn, viết từ DAC-TA.md, không import tệp nào của phép đo.

Một lỗi trong mã đo (nhìn trước đáp án, đếm nhầm hạng) sẽ ra cùng một con số mỗi lần chạy lại, nên chạy lại không bắt được.
Bản này đếm AUC bằng cách so từng cặp và giải hồi quy bằng phép khử; khác bảng đã commit ở chữ số thứ tư là thoát 1.

    python3 -I ml/bai-lam-that/doi_chieu.py        cần chay.py đã tải dữ liệu
"""
import csv
import hashlib
import json
import math
import sys
from collections import defaultdict
from itertools import groupby
from pathlib import Path

DAY = Path(__file__).resolve().parent


def doc():
    nop = defaultdict(list)
    with (DAY / ".du-lieu" / "progfeed.csv").open(newline="") as f:
        for r in csv.DictReader(f):
            if r["test_name"] not in ("hello.py author", "hello.py exists"):
                cau = (r["lab"], r["source_file"], r["function_name"] or r["test_name"])
                nop[r["student_id"], cau].append((r["submission_timestamp"], r["status"] == "passed"))
    nguoi_cua = defaultdict(set)
    for n, c in nop:
        nguoi_cua[c].add(n)
    lam = defaultdict(list)
    for (n, c), ds in nop.items():
        if len(nguoi_cua[c]) >= 50:
            dau = min(t for t, _ in ds)
            lam[n].append({"t": dau, "c": c, "d": int(next(d for t, d in ds if t == dau)),
                           "sai": sum(not d for _, d in ds), "cuoi": max(t for t, _ in ds)})
    lam = {n: sorted(v, key=lambda x: (x["t"], x["c"])) for n, v in lam.items() if len(v) >= 5}
    thu_tu = sorted(lam, key=lambda n: hashlib.sha256(("pe-t8-" + n).encode()).hexdigest())
    return lam, thu_tu[100:], thu_tu[:100]


def sg(z):
    return 1 / (1 + math.exp(-z))


def lg(p):
    return math.log(p / (1 - p))


def kho(chuoi):
    """Độ khó của từng câu, kéo về mức chung như có thêm 4 người."""
    theo = defaultdict(list)
    for q in chuoi:
        for x in q:
            theo[x["c"]].append(x["d"])
    chung = sum(map(sum, theo.values())) / sum(map(len, theo.values()))
    return {c: min(0.98, max(0.02, (sum(y) + 4 * chung) / (len(y) + 4))) for c, y in theo.items()}


def du_kien(q, p, cach):
    """(dữ kiện, đúng hay sai, câu) của từng lần làm; các câu nộp cùng lúc không nhìn nhau."""
    ra, truoc, suc, gan = [], [], 0.0, {}
    for t, nhom in groupby(q, key=lambda x: x["t"]):
        nhom = list(nhom)
        mau = sum(p[x["c"]] * (1 - p[x["c"]]) for x in truoc) + 2
        for x in nhom:
            f = [1.0, lg(p[x["c"]])]
            if cach in ("elo", "ung-vien"):
                f.append(suc)
            if cach == "luat-pe":
                f.append(gan.get(x["c"][0][-2:], 0.6))
            if cach == "ung-vien":
                f.append(sum(z["d"] - p[z["c"]] for z in truoc) / mau)
                f.append(sum(math.log(z["sai"]) for z in truoc if not z["d"] and z["cuoi"] < t) / mau)
            ra.append((f, x["d"], x["c"]))
        for x in nhom:
            suc += 0.5 * (x["d"] - sg(lg(p[x["c"]]) + suc))
            gan[x["c"][0][-2:]] = 0.9 if x["d"] else 0.35
        truoc += nhom
    return ra


def khu(A, b):
    n = len(b)
    M = [[*A[i], b[i]] for i in range(n)]
    for i in range(n):
        q = max(range(i, n), key=lambda r: abs(M[r][i]))
        M[i], M[q] = M[q], M[i]
        for r in range(n):
            if r != i:
                k = M[r][i] / M[i][i]
                M[r] = [u - k * v for u, v in zip(M[r], M[i])]
    return [M[i][n] / M[i][i] for i in range(n)]


def hoc_he_so(D):
    n = len(D[0][0])
    w, phat = [0.0] * n, [1e-3] + [1.0] * (n - 1)
    for _ in range(30):
        g = [phat[i] * w[i] for i in range(n)]
        H = [[phat[i] * (i == j) for j in range(n)] for i in range(n)]
        for f, d, _c in D:
            p = sg(sum(a * b for a, b in zip(w, f)))
            for i in range(n):
                g[i] += (p - d) * f[i]
                for j in range(n):
                    H[i][j] += p * (1 - p) * f[i] * f[j]
        w = [a - b for a, b in zip(w, khu(H, g))]
    return w


def auc(dung, sai):
    return sum((a > b) + 0.5 * (a == b) for a in dung for b in sai) / (len(dung) * len(sai))


def do(cach, hoc, thu):
    D = []
    for f in range(5):
        p = kho([q for i, q in enumerate(hoc) if i % 5 != f])
        for i, q in enumerate(hoc):
            if i % 5 == f:
                D += du_kien(q, p, cach)
    w, p = hoc_he_so(D), kho(hoc)
    ra = [(sg(sum(a * b for a, b in zip(w, f))), d, c) for q in thu for f, d, c in du_kien(q, p, cach)]
    tu = mau = 0.0
    for cau in {c for *_, c in ra}:
        a, b = [x for x, d, c in ra if c == cau and d], [x for x, d, c in ra if c == cau and not d]
        if a and b:
            nang = len(a) * len(b) / (len(a) + len(b))
            tu, mau = tu + nang * auc(a, b), mau + nang
    return {"auc_trong_cau": tu / mau, "auc": auc([x for x, d, _ in ra if d], [x for x, d, _ in ra if not d]),
            "log_loss": -sum(math.log(x if d else 1 - x) for x, d, _ in ra) / len(ra)}


def main() -> int:
    lam, hoc, thu = doc()
    bang = json.loads((DAY / "ket-qua" / "bang.json").read_text("utf-8"))["cach"]
    lech = 0
    for cach in ("do-kho", "luat-pe", "elo", "ung-vien"):
        for thuoc, x in do(cach, [lam[n] for n in hoc], [lam[n] for n in thu]).items():
            khop = abs(x - bang[cach][thuoc]["so"]) < 1e-4
            lech += not khop
            print(f"{cach:9} {thuoc:14} {x:.4f}  bảng {bang[cach][thuoc]['so']:.4f}  {'khớp' if khop else 'LỆCH'}")
    return int(lech > 0)


if __name__ == "__main__":
    sys.exit(main())
