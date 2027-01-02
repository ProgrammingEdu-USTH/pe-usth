import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire, stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const GOC = new URL('../../frontend/src/lib/dai-thien-van/', import.meta.url);

const docJson = (tep) => JSON.parse(readFileSync(new URL(`../../frontend/src/lib/${tep}`, import.meta.url), 'utf8'));

export function soBaiThat() {
  const tinh = docJson('doc-courses.json');
  const dem = (ds) => ds.map((m) => m.lessons.length);
  return {
    python: dem(docJson('curricula.json').CURRICULA.python_advanced.modules),
    sql: dem(tinh.database.modules),
    'database-advanced': dem(tinh.database_advanced.modules),
    'machine-learning': dem(tinh.machine_learning.modules),
  };
}

export const cuaFrontend = createRequire(new URL('../../frontend/package.json', import.meta.url));

export async function mayChuTs(trang) {
  const may = createServer((yeu, tra) => {
    const duong = new URL(yeu.url, 'http://x').pathname.slice(1);
    if (!duong) return tra.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(trang);
    const tep = fileURLToPath(new URL(duong, GOC));
    if (!tep.startsWith(fileURLToPath(GOC)) || !tep.endsWith('.ts') || !existsSync(tep)) return tra.writeHead(404).end();
    return tra.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' }).end(stripTypeScriptTypes(readFileSync(tep, 'utf8')));
  });
  await new Promise((xong) => may.listen(0, '127.0.0.1', xong));
  return { url: `http://127.0.0.1:${may.address().port}/`, dong: () => may.close() };
}
