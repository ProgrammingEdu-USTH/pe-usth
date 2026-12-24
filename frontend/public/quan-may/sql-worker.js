'use strict';
importScripts('/lab-sql/vendor/sql-wasm.js', '/lab-sql/grade.js');

const ready = initSqlJs({ locateFile: (file) => '/lab-sql/vendor/' + file });

function answer(db, sql) {
  let last = null;
  for (const statement of db.iterateStatements(sql)) {
    const columns = statement.getColumnNames(), values = [];
    while (statement.step()) values.push(statement.get());
    if (columns.length) last = { columns, values };
  }
  return last;
}

function grade(SQL, spec, sql, ordered) {
  const db = new SQL.Database();
  try {
    db.exec(spec.setup);
    const got = answer(db, sql);
    if (!got) return { id: spec.id, ok: false, error: { kind: 'empty' }, trace: [] };
    const diff = LabSql.soSanh(spec.want, got, ordered);
    return { id: spec.id, ok: !diff, diff, got: { columns: got.columns, values: got.values.slice(0, 40) }, trace: [] };
  } catch (error) {
    return { id: spec.id, ok: false, error: { kind: 'sql', msg: String((error && error.message) || error).slice(0, 200) }, trace: [] };
  } finally {
    db.close();
  }
}

self.onmessage = async ({ data }) => {
  try {
    const SQL = await ready;
    if (data.type === 'warmup') self.postMessage({ type: 'ready' });
    else if (data.type === 'run') self.postMessage({ type: 'result', loai: 'run', result: { cases: data.cases.map((spec) => grade(SQL, spec, data.sql, data.ordered)) } });
  } catch (error) {
    self.postMessage({ type: 'fatal', message: String((error && error.message) || error) });
  }
};
