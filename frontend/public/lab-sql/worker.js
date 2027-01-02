importScripts('vendor/sql-wasm.js', 'grade.js', 'ad01-data.js');

let SQL = null;
const sanSang = initSqlJs({ locateFile: (f) => 'vendor/' + f }).then((s) => {
  SQL = s;
  self.postMessage({ loai: 'san-sang' });
});

self.onmessage = async (e) => {
  const { id, op, sql, mai } = e.data;
  await sanSang;
  try {
    if (op === 'chay') {
      const db = new SQL.Database();
      try {
        db.exec(mai ? LabSqlAd01.de.duLieu[1].sql : LabSqlAd01.QUAN);
        const kq = LabSql.chay(db, sql);
        self.postMessage({ id, ok: true, bang: { cot: kq.columns, hang: kq.values } });
      } finally {
        db.close();
      }
    } else if (op === 'cham') {
      const kq = LabSql.chamBai(SQL, LabSqlAd01.de, sql);
      const chinh = kq.theoBo.find((x) => !x.an);
      const an = kq.theoBo.find((x) => x.an);
      self.postMessage({
        id,
        ok: true,
        dat: kq.dat,
        phanHoi: kq.phanHoi,
        datChinh: chinh ? chinh.dat : false,
        datAn: an ? an.dat : false,
        bang: chinh && chinh.nhan ? { cot: chinh.nhan.columns, hang: chinh.nhan.values } : null,
      });
    }
  } catch (err) {
    self.postMessage({ id, ok: false, loi: String(err && err.message ? err.message : err) });
  }
};
