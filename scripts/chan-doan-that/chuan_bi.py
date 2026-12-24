"""Lấy bài SAI thật từ ProgFeed, kèm dòng mà CHÍNH người đó sửa sau này. Ghi ra .du-lieu/ (không theo dõi trong git).

Mã sinh viên không bao giờ được chạy ở đây, chỉ đọc cây cú pháp. Chạy mã là việc của bộ chấm trong Pyodide (do.mjs).
"""
import ast
import csv
import difflib
import io
import json
import sys
import tokenize
from collections import defaultdict
from pathlib import Path

DAY = Path(__file__).parent
sys.path.insert(0, str(DAY.parents[1] / "ml" / "bai-lam-that"))
from nap import tai_progfeed  # noqa: E402 - cùng tệp, cùng commit và sha256 đã ghim với phép đo mô hình


def dong_ma(code):
    """[(số dòng, chữ)] của các dòng có mã: bỏ dòng trống, chú thích và docstring."""
    cay = ast.parse(code)
    bo = set()
    for n in ast.walk(cay):
        if isinstance(n, ast.Expr) and isinstance(n.value, ast.Constant) and isinstance(n.value.value, str):
            bo.update(range(n.lineno, n.end_lineno + 1))
    dong = code.split("\n")
    for t in tokenize.generate_tokens(io.StringIO(code + "\n").readline):
        if t.type == tokenize.COMMENT:
            i = t.start[0] - 1
            dong[i] = dong[i][: t.start[1]]
    return [(i + 1, d.rstrip()) for i, d in enumerate(dong) if d.strip() and i + 1 not in bo]


def cho_sua(sai, dung):
    """Các dòng của `sai` bị đổi để thành `dung`. Chỗ chỉ thêm dòng thì tính hai dòng kề hai bên chỗ thêm."""
    a, b = dong_ma(sai), dong_ma(dung)
    ra = set()
    for op, i, j, _, _ in difflib.SequenceMatcher(None, [x[1] for x in a], [x[1] for x in b], autojunk=False).get_opcodes():
        if op in ("replace", "delete"):
            ra.update(x[0] for x in a[i:j])
        elif op == "insert":
            ra.update(x[0] for x in a[max(0, i - 1) : i + 1])
    return sorted(ra)


def tu_cua(code):
    """Dãy từ của mã, tên riêng thay bằng thứ tự xuất hiện: hai bài khác nhau ở tên biến thì coi là như nhau."""
    cay = ast.parse(code)
    rieng = {n.arg for n in ast.walk(cay) if isinstance(n, ast.arg)} | {n.id for n in ast.walk(cay) if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Store)}
    so, ra = {}, []
    for t in tokenize.generate_tokens(io.StringIO("\n".join(d for _, d in dong_ma(code)) + "\n").readline):
        if t.string.strip():
            ra.append(so.setdefault(t.string, f"v{len(so)}") if t.string in rieng else t.string)
    return ra


def gan_nhat(sai, dung):
    """Bài ĐÚNG giống bài sai nhất trong số bài đúng của người khác."""
    s = difflib.SequenceMatcher(None, autojunk=False)
    s.set_seq2(sai)
    tot, diem = None, -1.0
    for code, tu in dung:
        s.set_seq1(tu)
        if s.real_quick_ratio() > diem and s.quick_ratio() > diem and (r := s.ratio()) > diem:
            tot, diem = code, r
    return tot


def lay(dong, cac_de):
    nop = defaultdict(dict)  # (người, hàm) -> {lúc: [mã, đạt hết không]}
    for r in dong:
        f = r["function_name"]
        if f in cac_de and f"def {f}" in r["code_snippet"]:
            x = nop[r["student_id"], f].setdefault(r["submission_timestamp"], [r["code_snippet"].replace("\r\n", "\n").replace("\t", "    "), True])
            x[1] &= r["status"] == "passed"
    sai, dung, bo = {}, defaultdict(dict), 0
    for (nguoi, f), cac in sorted(nop.items()):
        ds = [cac[k] for k in sorted(cac)]
        for i, (code, dat) in enumerate(ds):
            try:
                khoa = ast.dump(ast.parse(code))
            except (SyntaxError, ValueError):
                bo += not dat
                continue
            if dat:
                dung[f].setdefault(khoa, (nguoi, code))
                continue
            sua = next((c for c, d in ds[i + 1 :] if d), None)
            cu = sai.setdefault((f, khoa), {"de": f, "nguoi": nguoi, "code": code, "sua": None})
            if cu["sua"] is None and sua:
                cu["sua"], cu["nguoi"], cu["code"] = sua, nguoi, code
    # Một mã có người đạt, có người trượt là do máy chấm gốc hay do phần khác của tệp: không biết nó sai thật hay không thì bỏ
    con = [v for (f, k), v in sai.items() if k not in dung[f]]
    tu = {f: [(n, c, tu_cua(c)) for n, c in ds.values()] for f, ds in dung.items()}
    for v in con:
        ma = dong_ma(v["code"])
        v["soDong"], v["cacDong"] = len(ma), [i for i, _ in ma]
        v["dongSua"] = cho_sua(v["code"], v["sua"]) if v["sua"] else None
        ban = gan_nhat(tu_cua(v["code"]), [(c, t) for n, c, t in tu[v["de"]] if n != v["nguoi"]])
        v["dongBan"] = cho_sua(v["code"], ban) if ban else None
        v["maBan"] = ban
    return {"sai": con, "dung": {f: [c for _, c in d.values()] for f, d in dung.items()}, "khongDocDuoc": bo}


if __name__ == "__main__":
    csv.field_size_limit(10**9)
    with tai_progfeed().open(newline="") as f:
        kq = lay(csv.DictReader(f), set(sys.argv[1].split(",")))
    ra = DAY / ".du-lieu" / "bai.json"
    ra.parent.mkdir(exist_ok=True)
    for v in kq["sai"]:
        del v["nguoi"], v["sua"]
    ra.write_text(json.dumps(kq, ensure_ascii=False), encoding="utf-8")
    print(json.dumps({"sai": len(kq["sai"]), "coBanSua": sum(v["dongSua"] is not None for v in kq["sai"]), "khongDocDuoc": kq["khongDocDuoc"]}))
