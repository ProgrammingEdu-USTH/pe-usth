# Chính sách xuống dòng (T-02)

Dành cho: ai làm việc với repo này trên Windows, và ai sửa `.gitattributes`.

## Luật

| Loại tệp | Trong git | Trên đĩa (mọi máy) | Khai ở |
|---|---|---|---|
| Văn bản (mã, JSON, Markdown, CSS, SVG…) | LF | LF | `* text=auto eol=lf` |
| Nhị phân (ảnh, phông, wheel, wasm, pdf…) | nguyên byte | nguyên byte | `*.png binary` … |
| Vendor: `frontend/public/pyodide/**`, `frontend/public/monaco/**` | nguyên byte | nguyên byte | `-text` |
| Bản chép Giao_Trinh_PE: `scripts/pe-doc/source/**` | nguyên byte (94 tệp CRLF, 4 tệp lẫn) | nguyên byte | `-text` |

Dòng `* text=auto eol=lf` phải đứng **đầu** `.gitattributes`. Trong tệp này dòng sau thắng dòng trước,
nên đặt nó sau các dòng `-text` là bỏ mất luật giữ byte của vendor (đo ngày 20/12/2026 trên một bản
nháp: `git check-attr` báo `text: auto` cho cả 143 tệp Pyodide và Monaco).

`eol=lf` thắng `core.autocrlf`. Vì vậy máy Windows có `core.autocrlf=true` ở cấp hệ thống (mặc định
của Git for Windows) vẫn checkout ra LF; không ai cần đổi cấu hình git của mình.

`.editorconfig` bảo trình soạn thảo ghi LF và UTF-8. Nó cố ý không bật `insert_final_newline` hay
`trim_trailing_whitespace`, vì mở rồi lưu một tệp sinh ra (`out/`, `curricula.json`) sẽ làm lệch bản dựng
đã commit.

## Vì sao

Trước T-02 repo chỉ khai `-text` cho vendor. Máy Windows đổi LF thành CRLF lúc checkout, `git status`
không hiện gì vì so sánh đã bỏ CR, nhưng test và script đọc tệp thì thấy CR:

- Cây chính `D:/pe_usth` ngày 20/12/2026: 679 tệp `i/lf w/crlf` (`git ls-files --eol`).
- Mô phỏng clone mới với `core.autocrlf=true` từ `main`: 1 855 tệp CRLF; `da-nap-hash-sync.spec.ts` và
  `lesson-import.service.spec.ts` đỏ (2 bộ, 4 ca trượt và 1 bộ không chạy được). Cùng phép mô phỏng trên
  nhánh có chính sách: 94 tệp CRLF (đúng 94 tệp CRLF trong blob của bản chép), 2 bộ đó 40/40 ca đạt.
  Đây là bẫy #363 trong BAY-DA-GAP.md.

## Cổng: `node scripts/check-eol.mjs`

Thoát 1 khi: một tệp được theo dõi không có luật nào (dòng `*` bị gỡ); một tệp văn bản có CR trong blob;
một tệp văn bản có CR trên đĩa. CI chạy `--chi-blob` vì checkout trên CI luôn sạch. Thoát 2 khi không
chạy được git hoặc đọc ra 0 tệp.

Ablate ngày 20/12/2026 (trên clone mô phỏng): gỡ dòng `*` → 1 660 lỗi, thoát 1; gỡ dòng
`scripts/pe-doc/source/** -text` → 98 lỗi blob, thoát 1; ghi `src/main.ts` thành CRLF → 1 lỗi đĩa,
thoát 1 (và 0 lỗi với `--chi-blob`); nền → 0 lỗi, thoát 0.

## Chuyển một cây làm việc cũ

Chính sách không tự ghi lại tệp đã có trên đĩa: git chỉ ghi tệp khi nó đổi. Cây cũ vẫn giữ CRLF tới khi
chạy:

```bash
node scripts/chuyen-eol-lf.mjs           # chạy thử: đếm tệp còn CR
node scripts/chuyen-eol-lf.mjs --apply   # đổi tại chỗ
```

Script không mất thay đổi chưa commit:

- Tệp văn bản: bỏ CR tại chỗ. Tệp đang sửa dở giữ nguyên phần sửa.
- Tệp `-text`: chỉ đổi khi bản bỏ CR trùng từng byte với blob. Không trùng thì là sửa thật, để nguyên.
- Đổi xong, git vẫn báo ` M` cho tệp vừa đổi dù `git diff` rỗng, và `git update-index --refresh` chỉ in
  "needs update". Script `git add` lại đúng những tệp có `git diff --quiet` (nội dung khớp index), nên
  không stage thêm gì. Tệp đang sửa dở không bị stage.
- So `git status --porcelain` trước và sau; khác nhau thì thoát 1 và in mục khác.

Đã thử trên clone mô phỏng có 5 mục trong `git status` (1 tệp đã stage, 1 tệp sửa dở CRLF, 1 tệp bản chép
`-text` sửa thật, 2 tệp mới): đổi 1 756 tệp, `git status` giữ đúng 5 mục, `git diff` chỉ còn hai tệp sửa
thật, còn 0 tệp văn bản có CR.

Ca Kiên gặp khi kiểm #139 (21/12/2026), dựng lại trên Linux với `core.autocrlf=true` ngày 23/12/2026: clone từ
trước #139, sửa dở `src/main.ts`, chuyển sang bản có chính sách rồi `touch` mọi tệp → `git status` 107 mục, 106 là
bản chép `-text` có blob LF mà đĩa CRLF. Chạy script với `--apply` (chừng 1,5 phút): đổi 1 610 tệp, `git status` còn
đúng một mục là chỗ sửa dở, `check-eol` 0 lỗi. Nhờ vậy không bắt buộc phải clone lại. Chưa chạy trên máy Windows thật.

**Đừng dùng** `git add --renormalize .` trên cây cũ: ở ca trên nó stage cả 106 tệp bản chép thành CRLF.

**Đừng dùng** `git rm --cached -r . && git reset --hard`: nó xoá thay đổi chưa commit. `git reset --hard`
và `git checkout-index -a -f` một mình không ghi lại tệp nào.

**Trên `D:/pe_usth`:** chưa chạy. Cây đó đang có thay đổi chưa commit của một agent khác
(`codex/pe-remediation`). Chỉ chạy khi người làm nhánh đó đồng ý.
