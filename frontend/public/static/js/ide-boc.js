/*
 * Lớp bọc Python cho mỗi lần Chạy ở /ide. CỐ Ý viết bằng Python chứ không xử ở JS: chỉ
 * trong Python mới lọc được frame của traceback theo `co_filename`, và cũng chỉ
 * ở đây mới thay được `input()`.
 *
 * Nằm riêng một tệp (tách khỏi ide.worker.js ngày 23/12/2026) để `node --test` nạp được và chạy nó bằng Pyodide thật.
 *
 * `input()` HOẠT ĐỘNG THẾ NÀO: worker đang chạy thì không nhận được gì từ trang, nên không thể đứng chờ người học gõ. Thay
 * vào đó chương trình DỪNG ở input() chưa có câu trả lời, trang hiện ô để gõ, rồi chạy LẠI từ đầu với các câu đã gõ. Người
 * học thấy đúng như một cửa sổ dòng lệnh. Hạt ngẫu nhiên giữ nguyên giữa các lượt chạy lại, không thì trò "đoán số" đổi số
 * bí mật sau mỗi lần gõ. Bên gọi không gửi `nhap` (Quán Mây) thì giữ luật cũ: input() báo EOFError.
 */
export const BOC_PYTHON = [
  'import builtins, json, linecache, os, random, sys, traceback',
  '',
  '_ide = {"eof": 0, "cho": False, "i": 0, **json.loads(__ide_nhap_json)}',
  'if _ide["hat"] is not None:',
  '    random.seed(_ide["hat"])',
  '',
  'class _IdeCho(BaseException):',
  '    pass',
  '',
  // `except:` trần nuốt cả _IdeCho, và `while True: try: n = int(input()) except: ...` là bài mẫu của mọi giáo trình: không có
  // bước này thì nó quay mãi tới hết 15 giây. Ném lại ở DÒNG kế tiếp của main.py là ra ngoài khối try vừa nuốt.
  'def _ide_dung(khung, su_kien, _):',
  '    if su_kien == "line" and khung.f_code.co_filename == "main.py":',
  '        raise _IdeCho()',
  '    return _ide_dung',
  '',
  'def _ide_input(prompt=""):',
  '    sys.stdout.write(str(prompt))',
  '    if _ide["i"] < len(_ide["dong"]):',
  '        _ide["i"] += 1',
  '        dong = _ide["dong"][_ide["i"] - 1]',
  '        sys.stdout.write(dong + "\\n")', // cửa sổ dòng lệnh thật cũng hiện lại chữ vừa gõ
  '        return dong',
  // Hết câu trả lời mà trang không hỏi thêm được: ném EOFError giống CPython khi `python main.py < input.txt` cạn dòng.
  // Mặc định của Pyodide là "OSError: [Errno 29] I/O error", người mới không đọc được.
  '    if _ide["het"]:',
  '        _ide["eof"] += 1',
  '        raise EOFError("EOF when reading a line")',
  '    _ide["cho"] = True',
  '    khung = sys._getframe(1)',
  '    while khung is not None:',
  '        if khung.f_code.co_filename == "main.py":',
  '            khung.f_trace = _ide_dung',
  '        khung = khung.f_back',
  '    sys.settrace(_ide_dung)',
  '    raise _IdeCho()',
  '',
  'builtins.input = _ide_input',
  '',
  // Traceback in lại dòng mã lấy từ linecache. Bộ ghi vết và "Thử cho hỏng" chạy chung worker này và cũng gọi mã là main.py, nên
  // không ghi đè thì lỗi ở dòng 2 hiện kèm dòng 2 của chương trình XEM TRƯỚC ĐÓ.
  'linecache.cache["main.py"] = (len(__ide_src), None, __ide_src.splitlines(True), "main.py")',
  '',
  'try:',
  '    exec(compile(__ide_src, "main.py", "exec"), {"__name__": "__main__"})',
  'except _IdeCho:',
  '    sys.settrace(None)',
  '    sys.__ide_exit = 0',
  'except SystemExit as e:',
  // CPython: `sys.exit("lời nhắn")` IN lời nhắn ra stderr rồi thoát 1. Bắt
  // SystemExit mà quên in thì người học gọi sys.exit("thiếu dữ liệu") sẽ
  // thấy một ô console trống và không hiểu vì sao chương trình dừng.
  '    if e.code is None:',
  '        sys.__ide_exit = 0',
  '    elif isinstance(e.code, int):',
  '        sys.__ide_exit = e.code',
  '    else:',
  '        print(e.code, file=sys.stderr)',
  '        sys.__ide_exit = 1',
  'except BaseException as e:',
  // Bỏ các frame KHÔNG thuộc chương trình người học: ruột Pyodide
  // (`_pyodide/_base.py` → `eval_code_async` → `run_async`) và chính lớp bọc
  // này (`<exec>`, trong đó có `_ide_input` ở trên). Không lọc thì mỗi lỗi lòi
  // ra 10 dòng vô nghĩa TRƯỚC dòng của người học — đường Docker cũ chạy
  // `python main.py` nên traceback vốn đã sạch, để nguyên thì chính lần chuyển
  // sang client làm thông báo lỗi tệ hơn trước.
  //
  // Lọc theo danh sách LOẠI TRỪ, không phải chỉ giữ main.py: lỗi nằm trong
  // thư viện thật (`json/decoder.py`…) thì frame đó vẫn cần hiện, y như CPython.
  //
  // Vẫn in ra STDERR: `ide-runner.ts:263` nhận diện MemoryError/OverflowError
  // bằng regex trên stderr để thay worker, đổi chỗ in là phá luôn việc đó.
  '    def _bo(f):',
  '        return f.filename == "<exec>" or "/_pyodide/" in f.filename',
  '    def _don(te):',
  '        te.stack = traceback.StackSummary.from_list(',
  '            [f for f in te.stack if not _bo(f)])',
  // `raise X from Y` và lỗi lồng trong except: mỗi tầng có stack riêng, không
  // dọn thì vẫn lòi ruột Pyodide ở tầng dưới.
  '        for con in (te.__cause__, te.__context__):',
  '            if con is not None:',
  '                _don(con)',
  '    te = traceback.TracebackException.from_exception(e)',
  '    _don(te)',
  '    sys.stderr.write("".join(te.format()))',
  '    sys.__ide_exit = 1',
  'else:',
  '    sys.__ide_exit = 0',
  // Mã người học có `except:` trần đứng ở dòng CUỐI thì chương trình đi hết mà không còn dòng nào để ném lại.
  'if _ide["cho"]:',
  '    sys.settrace(None)',
  '',
  'if _ide["eof"]:',
  '    if _ide["hat"] is None:',
  // Cùng một câu với ô chạy tự do (xem `_notes()` trong studio-harness.py): hai
  // nơi nói khác nhau về cùng một giới hạn thì người học tưởng là hai lỗi khác.
  '        print("[nhập liệu] Ô này không nhập được từ bàn phím, nên input() báo "',
  '              "EOFError. Gán sẵn giá trị để thử: ten = \\"Hoa\\" thay cho "',
  '              "ten = input(\\"Tên: \\").", file=sys.stderr)',
  '    else:',
  '        print("[nhập liệu] Chương trình còn hỏi mà không còn gì để đọc, nên input() báo EOFError.", file=sys.stderr)',
  '',
  // Dòng cuối không có xuống dòng (câu hỏi của input(), hay `print(i, end=" ")`) nằm kẹt trong bộ đệm của Pyodide: flush() không
  // đẩy nó ra, chỉ fsync mới đẩy. Trước 23/12/2026 chương trình chỉ in bằng end="" hiện "(Không có đầu ra)", và phần kẹt lại rơi
  // vào kết quả của lần chạy SAU.
  // Lấy lại luồng gốc trước: mã người học có thể đã thay sys.stdout bằng StringIO rồi dừng giữa chừng.
  'sys.stdout, sys.stderr = sys.__stdout__, sys.__stderr__',
  'for _o, _so in ((sys.stdout, 1), (sys.stderr, 2)):',
  '    _o.flush()',
  '    os.fsync(_so)',
].join('\n');
