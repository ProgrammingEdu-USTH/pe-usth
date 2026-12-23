// BÀI NÀO DẠY CẤU TRÚC NÀO. Soạn tay, dung.mjs kiểm: mỗi cấu trúc khai ở một bài phải THẬT SỰ có trong mã của bài đó. Mã của
// đề dùng cấu trúc không có trong bảng thì đề không dựng được: nó đòi thứ chưa bài nào dạy.
//
// Vì sao soạn tay mà không lấy "bài đầu tiên có mặt": vài bài dùng trước thứ dạy sau (PY12 dùng `for` để in dictionary, PY07
// dùng `try` để cho xem lỗi). Người học gặp chúng ở đó nhưng chưa được dạy viết.
export const DAY = {
  PY01: ['cu:Assign', 'hang:int', 'hang:str', 'toan:Add', 'toan:Mult', 'goi:print'],
  PY04: ['goi:int', 'goi:float', 'goi:type', 'hang:float'],
  PY05: ['toan:Sub', 'toan:Div', 'toan:FloorDiv', 'toan:Mod', 'cong-don', 'dau:USub'],
  PY06: ['goi:len', 'cu:Compare', 'so:Eq', 'noi-chuoi', 'lap-chuoi'],
  PY07: ['chi-so', 'cat-doan', 'so:In'],
  PY08: ['pt:strip', 'pt:rstrip', 'pt:lower', 'pt:title', 'pt:zfill', 'pt:split', 'cu:JoinedStr', 'dinh-dang', 'tach-bo'],
  PY09: ['cu:If', 'so:GtE', 'so:LtE', 'so:NotEq', 'so-noi', 'logic:And', 'dau:Not', 'hang:bool'],
  PY10: ['cu:List', 'pt:append', 'pt:extend', 'pt:insert', 'pt:remove', 'pt:pop', 'pt:sort', 'pt:reverse', 'pt:copy', 'cu:Delete'],
  PY11: ['cu:Tuple'],
  PY12: ['cu:Dict', 'pt:get', 'pt:update', 'pt:items', 'pt:keys', 'pt:values'],
  PY13: ['cu:Set', 'goi:set', 'goi:sorted', 'toan:BitAnd', 'toan:BitOr'],
  PY14: ['cu:For', 'goi:range', 'goi:enumerate', 'goi:zip', 'cu:ListComp', 'goi:list'],
  PY15: ['cu:While', 'cu:Break', 'cu:Continue'],
  PY16: ['cu:FunctionDef', 'cu:Return', 'mac-dinh', 'goi:sum', 'goi:min', 'goi:max'],
  PY17: ['ham-long', 'ten-ham', 'cu:Global', 'bien-rieng'],
  PY18: ['cu:Try', 'cu:ExceptHandler', 'cu:Raise', 'goi:ValueError', 'goi:str'],
};

// Cấu trúc bài có dạy nhưng không có trong khối mã nào. Mỗi dòng nêu lý do; `chu` thì dung.mjs tìm đúng chuỗi đó trong bài.
export const DAY_KHAC = {
  'thu-tu': { bai: 'PY05', chu: 'nhân và chia tính trước cộng và trừ' },
  'logic:Or': { bai: 'PY09', chu: '`or` chỉ cần một điều kiện đúng' },
  // Bài dạy `>=`, `<=` rồi tới PY15 mới viết `<`. Người đọc được `>=` thì đọc được `>`; đây là suy luận, không phải số đo.
  'so:Gt': { bai: 'PY09', vi: 'cùng họ với `>=`' },
  'so:Lt': { bai: 'PY09', vi: 'cùng họ với `<=`' },
};
