// Nạp dữ liệu tối thiểu vào Postgres CỤC BỘ pe_lt: 1 giảng viên, khoá python_advanced 179 bài.
// pg: cài tạm `npm i --no-save pg` (không thêm vào package.json).
const { Client } = require('pg');
const DB = process.env.LT_DB_URL || 'postgresql://postgres@127.0.0.1:5432/pe_lt';
if (/neon\.tech/.test(DB)) { console.error('Từ chối: chỉ nạp vào Postgres cục bộ.'); process.exit(2); }
const _l = require('../pe-da/out/lessons.json'); const l = Array.isArray(_l) ? _l : _l.lessons;
(async () => {
  const c = new Client({ connectionString: DB });
  await c.connect();
  const u = await c.query(`insert into users(name,email,role,password) values('GV','gv@lt.local','Giảng viên','x') on conflict(email) do update set name='GV' returning id`);
  await c.query(`insert into courses(id,title,rating,lessons,instructor_id,xp_reward,is_published,language) values('python_advanced','Python DA',5,179,$1,100,true,'python') on conflict(id) do nothing`, [u.rows[0].id]);
  for (const x of l) {
    await c.query(`insert into lessons(course_id,lesson_code,module,title,subtitle,sort_order,content_json,estimated_minutes,xp_reward) values('python_advanced',$1,$2,$3,$4,$5,$6,$7,$8)`,
      [x.lesson_code, x.module, x.title, x.subtitle, x.sort_order, x.content_json, x.estimated_minutes, x.xp_reward]);
  }
  console.log('ok', l.length); await c.end();
})().catch(e => { console.error(e.message); process.exit(1); });
