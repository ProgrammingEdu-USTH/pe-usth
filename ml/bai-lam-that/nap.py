"""Nạp bài làm: tải ProgFeed theo đúng commit đã ghim, hoặc đọc một tệp CSV theo mẫu của PE.

Cả hai đường ra cùng một dạng, nên phép đo và điều kiện không biết mình đang chạy trên dữ liệu nào.
"""
from __future__ import annotations

import csv
import hashlib
import re
import urllib.request
from collections import defaultdict
from pathlib import Path
from typing import NamedTuple

COMMIT = "e020c7c013187dba7b4130991eadc539d115526a"
URL = f"https://raw.githubusercontent.com/umass-ml4ed/progFeed-dataset-public/{COMMIT}/all_submissions_consolidated.csv"
SHA256 = "228124c59a5b5a87dec983b43099ec31abe6ca1dcfba45e3aaddc3d83382895b"
CHO = Path(__file__).parent / ".du-lieu" / "progfeed.csv"

COT_PE = ("nguoi", "cau", "phan", "luc", "dung")


class Lan(NamedTuple):
    """Lần làm ĐẦU của một người ở một câu, kèm số lần sai trước khi thôi sửa câu đó."""

    luc: str
    cau: int
    dung: int
    so_sai: int
    luc_cuoi: str  # lần nộp cuối của câu này: `so_sai` chỉ được dùng cho việc xảy ra SAU mốc đó


class BoDuLieu(NamedTuple):
    ten: str
    nguoi: list[str]
    chuoi: list[list[Lan]]  # một chuỗi mỗi người, xếp theo thời gian
    phan: list[int]  # phần (chủ đề) của từng câu
    ten_cau: list[str]


def tai_progfeed() -> Path:
    if not CHO.exists():
        CHO.parent.mkdir(exist_ok=True)
        with urllib.request.urlopen(URL, timeout=60) as r:  # noqa: S310 - địa chỉ cố định, có kiểm sha256 ngay dưới
            CHO.write_bytes(r.read())
    ma = hashlib.sha256(CHO.read_bytes()).hexdigest()
    if ma != SHA256:
        raise SystemExit(f"Dữ liệu tải về khác bản đã ghim (sha256 {ma}). Xoá {CHO} rồi chạy lại.")
    return CHO


def _dong_progfeed(tep: Path):
    with tep.open(newline="") as f:
        for r in csv.DictReader(f):
            # Hai phép thử này chỉ xem có tệp và có ghi tên hay không, không phải bài lập trình.
            if r["test_name"] in ("hello.py author", "hello.py exists"):
                continue
            cau = " · ".join((r["lab"], r["source_file"], r["function_name"] or r["test_name"]))
            yield r["student_id"], cau, int(re.sub(r"\D", "", r["lab"])), r["submission_timestamp"], int(r["status"] == "passed")


def _dong_pe(tep: Path):
    with tep.open(newline="", encoding="utf-8") as f:
        doc = csv.DictReader(f)
        thieu = [c for c in COT_PE if c not in (doc.fieldnames or [])]
        if thieu:
            raise SystemExit(f"Tệp thiếu cột {', '.join(thieu)}. Cần đủ: {', '.join(COT_PE)}.")
        for r in doc:
            yield r["nguoi"], r["cau"], int(r["phan"]), r["luc"], int(r["dung"])


def gom(ten: str, dong, *, nguoi_moi_cau: int = 50, lan_moi_nguoi: int = 5) -> BoDuLieu:
    """Mỗi dòng là một lần nộp của một câu. Giữ câu đủ người làm và người đủ lần làm."""
    nop: dict[tuple[str, str], list[tuple[str, int]]] = defaultdict(list)
    phan_cua: dict[str, int] = {}
    for nguoi, cau, phan, luc, dung in dong:
        nop[(nguoi, cau)].append((luc, dung))
        phan_cua[cau] = phan
    so_nguoi: dict[str, int] = defaultdict(int)
    for _, cau in nop:
        so_nguoi[cau] += 1
    ten_cau = sorted(c for c, n in so_nguoi.items() if n >= nguoi_moi_cau)
    so = {c: i for i, c in enumerate(ten_cau)}
    theo_nguoi: dict[str, list[Lan]] = defaultdict(list)
    for (nguoi, cau), ds in nop.items():
        if cau in so:
            ds.sort(key=lambda x: x[0])
            theo_nguoi[nguoi].append(Lan(ds[0][0], so[cau], ds[0][1], sum(1 for _, d in ds if not d), ds[-1][0]))
    nguoi = sorted(n for n, ds in theo_nguoi.items() if len(ds) >= lan_moi_nguoi)
    return BoDuLieu(ten, nguoi, [sorted(theo_nguoi[n]) for n in nguoi], [phan_cua[c] for c in ten_cau], ten_cau)


def nap(tep: str | None) -> BoDuLieu:
    if tep:
        return gom(Path(tep).name, _dong_pe(Path(tep)))
    return gom("ProgFeed", _dong_progfeed(tai_progfeed()))
