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
    if (res.ok && res.body && String(input?.url ?? input).includes(thuMuc)) demBanSao(res.clone()).catch(() => {});
    return res;
  };
}
