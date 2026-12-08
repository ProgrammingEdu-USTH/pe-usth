// Đếm byte runtime và thư viện đang tải để trang vẽ thanh tiến trình. Hai worker Python dùng chung.
// Đếm trên BẢN SAO và trả nguyên phản hồi gốc: Response dựng lại mất `url`, Chrome thôi lưu mã wasm đã biên dịch.

/** `bat` do worker bật: bộ chạy bài bản CŨ coi mọi thông điệp lạ là kết quả, nên chỉ gửi khi bên kia xin. */
export const dem = { bat: false };

export function demTai(thuMuc) {
  const goc = self.fetch.bind(self);
  let daTai = 0;
  const bao = () => {
    if (dem.bat) self.postMessage({ type: 'progress', bytes: daTai });
  };
  const demBanSao = async (ban) => {
    const doc = ban.body.getReader();
    let lan = 0;
    for (let phan = await doc.read(); !phan.done; phan = await doc.read()) {
      daTai += phan.value.byteLength;
      if (Date.now() - lan > 200) {
        lan = Date.now();
        bao();
      }
    }
    bao();
  };
  self.fetch = async (input, init) => {
    const res = await goc(input, init);
    // Bản sao đứt giữa chừng thì chỉ mất thanh tiến trình; lỗi thật Pyodide tự báo từ phản hồi gốc.
    if (res.ok && res.body && String(input?.url ?? input).includes(thuMuc)) demBanSao(res.clone()).catch(() => {});
    return res;
  };
}
