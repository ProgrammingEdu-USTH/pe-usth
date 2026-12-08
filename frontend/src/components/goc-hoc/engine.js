import { DATA, CAL, KEYS, SCODE, TU_SACH, QUAN_MAY } from './scene-data';
import { lofi } from './lofi';
import { datGiaoDien, docGiaoDien } from '@/lib/giao-dien';
import {
  taoTrangThaiDienDan,
  taiDanhSachBai,
  renderForumMarkup,
  wireForumInteractions,
} from '../forum/forum-lofi';

/*
 * Góc học PE — động cơ cảnh, port từ artifact cùng tên.
 *
 * Căn phòng là một sân khấu trong toạ độ ẢNH (2752 × 1536) với từng vật cắt
 * rời thành một lớp riêng, bầu trời chạy theo đồng hồ, giấy nhớ dưới cửa sổ là
 * thông báo, và mỗi vật mở ra một màn bằng Web Animations. Gọi
 * `initStudyRoom(host, state)` sau khi markup của SHELL_HTML đã nằm trong
 * `host`; hàm trả về một `dispose()` dọn sạch mọi timer, vòng khung hình và
 * listener.
 *
 * KHÁC BẢN GỐC — và đây là toàn bộ phần đáng đọc lại:
 *  · Bản gốc tự chứa giáo trình (ba khoá bịa) và số của người học (XP, huy
 *    hiệu, hạng, chuỗi ngày — tất cả viết cứng). Nay cả hai đến từ `state`:
 *    `state.content` là giáo trình THẬT đọc từ curricula.json, `state.user` là
 *    số THẬT của người học hoặc `null` ở từng trường. Không trường nào được
 *    phép "đoán": null thì in dấu "—". Xem src/lib/goc-hoc.ts.
 *  · Bỏ hẳn CHUỖI NGÀY (streak). Sản phẩm này đã gỡ chuỗi ngày (commit
 *    330a469, và e2e/unit/dead-routes.test.mjs canh cho nó không mọc lại), nên
 *    cái pill 🔥 12, vòng tròn đỏ 12 ngày trên lịch và ô "12 ngày liên tiếp"
 *    trong hồ sơ đều đi. Lịch tường nay chỉ khoanh HÔM NAY.
 *  · Bỏ hẳn Ổ KHOÁ trên sách. Mọi bài của khoá đều mở được từ trang khoá học,
 *    nên vẽ ổ khoá là nói sai về sản phẩm.
 */
export function initStudyRoom(host, state) {

/* ---- nội dung và số: giáo trình thật, số thật hoặc trống ---- */
const CONTENT = state.content;
const USER = state.user;
/* Tên hiển thị do người test tự đặt. React giữ localStorage (try/catch ở đó),
   engine chỉ gọi doc()/ghi() — xem StudyRoom.tsx. */
const TEN = state.ten || { doc: () => null, ghi: () => {} };
const MODULES = CONTENT.modules;
const SO = (v) => (typeof v === 'number' && isFinite(v) ? v.toLocaleString('vi-VN') : '—');
const DONE_COUNT = MODULES.reduce((s, m) => s + m.lessons.filter((l) => l.state === 'done').length, 0);
const TOTAL = CONTENT.course.total;
const PCT = TOTAL ? Math.round((DONE_COUNT / TOTAL) * 100) : 0;
/* Bài được gợi ý học tiếp (hoặc bài đầu khoá khi chưa biết tiến độ) và học
   phần của nó — dùng cho nút "Học tiếp", nhãn vật và màn Bài học. */
const CUR = (() => {
  for (const m of MODULES) for (const l of m.lessons) if (l.state === 'cur') return { m, l };
  const m0 = MODULES[0];
  return m0 && m0.lessons[0] ? { m: m0, l: m0.lessons[0] } : null;
})();
const lessonHref = (no) => CONTENT.course.lessonUrl + '?lesson=' + Math.max(0, no - 1);
/* Ba câu hỏi gợi ý của hộp "Hỏi gợi ý". Chúng là câu hỏi để NGƯỜI HỌC tự trả
   lời, không phải câu trả lời của một trợ lý — bản gốc cũng vậy, nhưng câu của
   nó nói về một bài C++ không tồn tại ở đây. */
const QS = ['Thử kể lại bằng lời: bài vừa đọc giải quyết việc gì, và nếu không có nó thì phải làm thế nào?',
  'Chạy thử đoạn mã trong bài rồi sửa một dòng cho sai hẳn đi — lỗi hiện ra có đúng chỗ bạn vừa sửa không?',
  'Nếu phải giải thích bài này cho một bạn chưa học, bạn sẽ bắt đầu từ câu nào?'];


/* ---- lifecycle helpers: everything the engine starts is tracked so it can be torn down ---- */
let dead = false;
const offs = [], timers = new Set(), rafs = new Set();
const on = (target, ev, fn, opts) => { target.addEventListener(ev, fn, opts); offs.push(() => target.removeEventListener(ev, fn, opts)); };
const setTimeout = (fn, ms, ...a) => { const id = window.setTimeout(() => { timers.delete(id); if (!dead) fn(...a); }, ms); timers.add(id); return id; };
const setInterval = (fn, ms, ...a) => { const id = window.setInterval(() => { if (!dead) fn(...a); }, ms); timers.add(id); return id; };
const clearTimeout = id => { timers.delete(id); window.clearTimeout(id); };
const clearInterval = clearTimeout;
const requestAnimationFrame = fn => { if (dead) return 0; const id = window.requestAnimationFrame(t => { rafs.delete(id); if (!dead) fn(t); }); rafs.add(id); return id; };
const cancelAnimationFrame = id => { rafs.delete(id); window.cancelAnimationFrame(id); };
const IW = 2752, IH = 1536;
const $ = (s, r = host) => r.querySelector(s);
const app = $('#app'), cam = $('#cam'), room = $('#room');
const EASE = 'cubic-bezier(.22,1,.36,1)';
let route = null, busy = false, opts = {}, windowOpen = false;
const par = {x:0,y:0,tx:0,ty:0};
const rmMQ = matchMedia('(prefers-reduced-motion: reduce)');
let RM = rmMQ.matches;
if (RM) app.classList.add('rm');
const NS = 'http://www.w3.org/2000/svg';
const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; };

/* ---------- cut-out objects ---------- */
const isBook = k => /^(book|pb|tb)\d+$/.test(k);
const KIND = {speaker:'speaker',laptop:'laptop',notebook:'notebook',phone:'phone',mug:'mug',calendar:'calendar',corkboard:'corkboard',
  cupTop:'trophy',cupLow:'trophy',medalTop:'medal',medalLow:'medal',medalHang:'medal'};
const ORIGIN = {calendar:'126px 38px',mug:'50% 85%',medalTop:'50% 22%',medalLow:'50% 20%',medalHang:'50% 14%',corkboard:'50% 0',phone:'50% 50%',notebook:'50% 80%'};
const GROUPS = [
  {g:'computer', route:'computer', label:'Laptop · Mở máy tính', keys:['laptop']},
  {g:'roadmap', route:'roadmap', label:'Bảng ghim · Lộ trình nghề', keys:['corkboard']},
  {g:'calendar', route:'calendar', label:'Lịch · Hôm nay', keys:['calendar']},
  {g:'practice', route:'practice', label:'Cuốn sổ · Ôn tập', keys:['notebook']},
  {g:'phone', route:'phone', label:'Điện thoại · Diễn đàn, hồ sơ và xếp hạng', keys:['phone']},
  {g:'mug', route:'mug', label:'Cốc cà phê · Nghỉ 5 phút', keys:['mug']},
  {g:'speaker', route:'speaker', label:'Loa · Bật nhạc lofi', keys:['speaker']},
  {g:'achievements', route:'achievements', label:'Kệ cúp · Thành tựu', keys:['cupTop','medalTop','medalHang','cupLow','medalLow']},
  {g:'window', route:'window', label:'Cửa sổ · Mở để hóng gió', keys:[], poly:[[[1036,158],[1842,158],[1842,1088],[1036,1088]]]},
  /* Cả tủ sách là MỘT đồ vật: bấm vào là sang Tủ sách khoá học, nơi mỗi cuốn là một khoá. */
  {g:'courses', route:'courses', label:'Tủ sách · Khoá học', keys:[], poly:TU_SACH.hits},
  /* Quán Mây là ngôi nhà ngoài cửa sổ: nằm trên vùng bấm của cửa sổ nên bấm vào nhà là vào quán. */
  {g:'quanmay', route:'quanmay', label:'Quán Mây · Ghé quán', keys:[], poly:QUAN_MAY.hits}
];
const itemsEl = $('#items'), glowsEl = $('#glows');
const EL = {}, GEL = {};
Object.entries(DATA.meta).forEach(([k,[x,y,w,h]])=>{
  const kind = isBook(k) ? 'book' : KIND[k];
  const d = document.createElement('div'); d.className = `item k-${kind}`; d.dataset.k = k;
  Object.assign(d.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px',transformOrigin:ORIGIN[k]||'50% 100%'});
  d.innerHTML = `<img src="/goc-hoc/items/${k}.webp" alt="">` + (kind==='trophy' ? `<div class="shine" style="-webkit-mask-image:url(/goc-hoc/items/${k}.webp);mask-image:url(/goc-hoc/items/${k}.webp)"></div>` : '');
  itemsEl.appendChild(d); EL[k] = d;
  if (kind==='book') return; /* sách là một phần của tủ: tủ sáng chung một viền */
  const g = document.createElement('div'); g.className = `glowi k-${kind}`; g.dataset.k = k;
  Object.assign(g.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px',transformOrigin:ORIGIN[k]||'50% 100%'});
  /* Ảnh quầng sáng chỉ lộ khi rê/chạm, sau màn mở đầu: `data-src` giữ ~415 KB lại tới lúc đó. */
  g.innerHTML = `<img data-src="/goc-hoc/items/${k}-g.webp" alt="">`; glowsEl.appendChild(g); GEL[k] = g;
});
/* Hai vật liền với phòng (không có hình cắt rời) chỉ cần lớp viền sáng. */
[['courses','bookcase',TU_SACH.box],['quanmay','quanmay',QUAN_MAY.box]].forEach(([nhom,tep,[x,y,w,h]])=>{
  const g = document.createElement('div'); g.className = `glowi k-${tep}`; g.dataset.g = nhom;
  Object.assign(g.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
  g.innerHTML = `<img data-src="/goc-hoc/items/${tep}-g.webp" alt="">`; glowsEl.appendChild(g); });
{ const [x,y,w,h] = QUAN_MAY.sign; Object.assign($('#quanSign').style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'}); }
// laptop screen life lives inside the laptop layer so it lifts with it
/* the laptop stands in front of the window glass, so it lives above the sash layer and carries its own light tint */
$('#itemsTop').appendChild(EL.laptop);
{ const [fx,fy,fw,fh] = [910, 810, 1166, 637]; Object.assign($('#front').style,{left:fx+'px',top:fy+'px',width:fw+'px',height:fh+'px'}); }
EL.laptop.insertAdjacentHTML('beforeend','<i class="tl m"></i><i class="tl d"></i><i class="tl s"></i>');
EL.laptop.querySelectorAll('.tl').forEach(t=>{ t.style.webkitMaskImage=t.style.maskImage='url(/goc-hoc/items/laptop.webp)'; });
/* Loa đứng trên bệ cửa, cũng nằm trước kính nên mang lớp ánh sáng riêng như laptop; ba nốt nhạc bay lên khi đang phát. */
$('#itemsTop').appendChild(EL.speaker);
EL.speaker.insertAdjacentHTML('beforeend','<i class="tl m"></i><i class="tl d"></i><i class="tl s"></i><b class="not">♪</b><b class="not">♫</b><b class="not">♪</b>');
EL.speaker.querySelectorAll('.tl').forEach(t=>{ t.style.webkitMaskImage=t.style.maskImage='url(/goc-hoc/items/speaker.webp)'; });
EL.laptop.insertAdjacentHTML('beforeend','<div id="screenWrap" aria-hidden="true"><div id="screenGlow"></div><div id="screen">'
  + '<div class="mbar"><b></b><i></i><i></i><i></i><em></em></div><div class="mmoon"></div><div class="mcity"></div>'
  + '<div class="mwin"><div class="sbar"><i></i><i></i><i></i><b>bai_hoc.py</b><span>Python</span></div><div class="sed"><div class="sgut" id="sgut"></div><pre id="scode"></pre></div></div>'
  + '<div class="mdock"><i></i><i></i><i></i></div></div></div>');
/* ---------- lịch tường ----------
 * Các ngày của tháng này, HÔM NAY được khoanh bằng một vòng vẽ tay.
 *
 * Bản gốc khoanh đỏ 12 ngày liên tiếp ("chuỗi học"). Hai lý do bỏ: sản phẩm đã
 * gỡ chuỗi ngày, và kể cả muốn vẽ lại thì cũng KHÔNG CÓ DỮ LIỆU — API chỉ trả
 * một con số `streak`, không trả tập ngày đã học, nên mọi vòng tròn ngoài
 * "hôm nay" đều là bịa. Ô ghi chú trên lịch vì vậy nói tiến độ khoá (số thật)
 * chứ không nói chuỗi. */
function ringPath(cx,cy,rx,ry){ const k=rx/16, j=ry/10, f=v=>v.toFixed(1);
  return `M${f(cx-16*k)} ${f(cy-2*j)}c${f(6*k)} ${f(-11*j)} ${f(26*k)} ${f(-12*j)} ${f(32*k)} ${f(-1*j)} ${f(5*k)} ${f(10*j)} ${f(-6*k)} ${f(18*j)} ${f(-18*k)} ${f(17*j)} ${f(-11*k)} ${f(-1*j)} ${f(-17*k)} ${f(-8*j)} ${f(-13*k)} ${f(-17*j)}`; }
function monthCells(){ const now=new Date(), y=now.getFullYear(), m=now.getMonth(), today=now.getDate();
  const first=(new Date(y,m,1).getDay()+6)%7, days=new Date(y,m+1,0).getDate(); const out=[];
  for (let d=1; d<=days; d++){ let i=first+d-1; if (i>34) i-=7; out.push({d,i,st: d===today?'today':''}); }
  return out; }
function calSVG(cells, labels, cw, fs, withIds){
  const lab=['T2','T3','T4','T5','T6','T7','CN'];
  let s = labels.map((p,i)=>`<text class="cl" x="${p[0]}" y="${p[1]}" font-size="${fs*0.9}">${lab[i]}</text>`).join('');
  monthCells().forEach(c=>{ const [x,y]=cells[c.i];
    s += `<text class="cd${c.st?' on':''}" x="${(x-cw*0.36).toFixed(1)}" y="${(y-cw*0.12).toFixed(1)}" font-size="${fs}">${c.d}</text>`;
    if (c.st) s += `<path class="ring ${c.st}" pathLength="100" ${withIds?'id="calPath"':''} d="${ringPath(x,y+cw*0.04,cw*0.42,cw*0.36)}"/>`; });
  return s; }
/* Thiếu số có hai lý do khác nhau: máy chưa có phiên, hoặc có phiên mà chưa đọc được (máy chủ đang thức
   dậy, mạng đứt). Mọi câu "thiếu số" chọn theo cờ này. */
const CO_PHIEN = USER.signedIn;
/* Chữ trong ô ghi chú dán trên lịch. `lessonsDone === null` nghĩa là CHƯA
   BIẾT (khách chưa có phiên, hay lượt gọi hỏng) — in "—", không in 0. */
const CAL_NOTE = USER.lessonsDone == null
  ? { to: '—', nho: CO_PHIEN ? 'chưa đọc được' : 'chưa có phiên học' }
  : { to: `${USER.lessonsDone}/${TOTAL}`, nho: 'bài đã xong' };
{ const [ox,oy,ow,oh] = DATA.meta.calendar; const rc = CAL.room.cells; const cw = Math.hypot(rc[1][0]-rc[0][0], rc[1][1]-rc[0][1]);
  const [p0,p1] = CAL.room.pic; const nx=(p0[0]+p1[0])/2-ox, ny=(p0[1]+p1[1])/2-oy, nw=(p1[0]-p0[0])*0.86;
  EL.calendar.insertAdjacentHTML('beforeend',`<div id="calNote" aria-hidden="true" style="left:${nx}px;top:${ny}px;--s:${(nw/150).toFixed(3)}"><svg viewBox="0 0 24 24"><path d="m5 12 4.5 4.5L19 7"/></svg><div><b>${CAL_NOTE.to}</b><small>${CAL_NOTE.nho}</small></div></div>
  <svg id="calSvg" viewBox="${ox} ${oy} ${ow} ${oh}" style="width:${ow}px;height:${oh}px">${calSVG(CAL.room.cells, CAL.room.labels, cw, cw*0.34, true)}</svg>`); }


function quadMatrix(w,h,q){
  const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]] = q;
  const dx1=x1-x2, dx2=x3-x2, dx3=x0-x1+x2-x3, dy1=y1-y2, dy2=y3-y2, dy3=y0-y1+y2-y3;
  const den = dx1*dy2-dx2*dy1, g=(dx3*dy2-dx2*dy3)/den, hh=(dx1*dy3-dx3*dy1)/den;
  const a=x1-x0+g*x1, b=x3-x0+hh*x3, c=x0, d=y1-y0+g*y1, e=y3-y0+hh*y3, f=y0;
  return `matrix3d(${a/w},${d/w},0,${g/w},${b/h},${e/h},0,${hh/h},0,0,1,0,${c},${f},0,1)`;
}
$('#screenWrap').style.transform = quadMatrix(560,350,[[50.7, 82.5], [344.0, 50.2], [348.8, 214.0], [76.6, 254.9]]);
/* laptop types the current lesson's code */
const slen = SCODE.map(l=>l.reduce((a,t)=>a+t[1].length,0));
const esc = t => t.replace(/&/g,'&amp;').replace(/</g,'&lt;');
const scodeEl = $('#scode');
$('#sgut').textContent = SCODE.map((_,i)=>i+1).join('\n');
let sl = 5, sc = 0;
function renderS(){
  let html='';
  for (let i=0;i<SCODE.length;i++){
    if (i<sl) html += SCODE[i].map(([c,t])=>c?`<span class="${c}">${esc(t)}</span>`:esc(t)).join('')+'\n';
    else if (i===sl){ let left=sc, p=''; for (const [c,t] of SCODE[i]){ if (left<=0) break; const part=t.slice(0,left); left-=part.length; p += c?`<span class="${c}">${esc(part)}</span>`:esc(part); } html += p+'<span class="scur"></span>\n'; }
  }
  scodeEl.innerHTML = html;
}
function typeS(){
  if (app.classList.contains('away') || RM || document.hidden || (L.mobile && !L.ngang)){ setTimeout(typeS, 2000); return; }
  if (sl >= SCODE.length){ setTimeout(()=>{ sl=5; sc=0; renderS(); setTimeout(typeS,1600); }, 9000); return; }
  sc += 2;
  if (sc > slen[sl]){ sl++; sc=0; renderS(); setTimeout(typeS, 900 + Math.random()*500); return; }
  renderS(); setTimeout(typeS, 280 + Math.random()*160);
}
renderS(); setTimeout(typeS, 3400);

/* ---------- hit areas (traced from each cut-out) ---------- */
const hotHit = $('#hotHit'); const HITEL = [];
GROUPS.forEach(G=>{
  const kp = G.poly ? G.poly.map(p=>[null,p]) : G.keys.flatMap(k=>DATA.hits[k].map(p=>[k,p])); const polys = kp.map(x=>x[1]);
  const lab = G.label + (G.state==='lock'?' · chưa mở':G.state==='done'?' · đã học':G.state==='cur'?' · đang học':'');
  const h = mk('g',{class:'o',tabindex:'0',role:'button','aria-label':lab,'data-g':G.g},hotHit);
  kp.forEach(([k,p])=>{ const e=mk('polygon',{points:p.map(q=>q.join(',')).join(' ')},h); if (k) e.dataset.k=k; });
  if (G.g==='achievements'){
    /* Nối liền khe hở giữa 2 cúp/huy chương hàng trên để rê ngang không bị rớt giữa chừng */
    const b = mk('rect',{x:1932,y:346,width:242,height:172,rx:18},h);
    b.dataset.k = 'cupTop';
  }
  G.hit = h; HITEL.push(h);
  const xs=[],ys=[]; polys.forEach(p=>p.forEach(q=>{xs.push(q[0]);ys.push(q[1]);}));
  G.box=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
});
// window and bookcase first in DOM so the objects in front of them (medals, laptop) win the hit test
['courses','window'].forEach(g=>hotHit.prepend(GROUPS.find(G=>G.g===g).hit));

const FOCUS = {
  computer:[800,1035,1180,1290], quanmay:[1590,700,1840,1090], roadmap:[462,388,725,1040],
  practice:[1280,1265,1625,1385], achievements:[1920,360,2170,950], phone:[1683,1300,1845,1386], calendar:[745,520,960,800]
};
const ROUTES = ['learn','roadmap','courses','practice','achievements','phone'];
const NAMES = {learn:'Học tiếp',roadmap:'Lộ trình',courses:'Khoá học',practice:'Ôn tập',achievements:'Thành tựu',phone:'Điện thoại'};

const FORUM_USER = state.forumUser
  ? { ...state.forumUser }
  : { id: null, name: USER.name || null, role: null };
const rawForumApi = state.forumApi || null;
const FORUM_API = rawForumApi
  ? {
      read: rawForumApi.read,
      write: rawForumApi.write,
      refreshUser: async () => {
        if (typeof rawForumApi.refreshUser !== 'function') return FORUM_USER;
        const u = await rawForumApi.refreshUser();
        if (dead || !u) return FORUM_USER;
        FORUM_USER.id = u.id ?? null;
        FORUM_USER.name = u.name ?? FORUM_USER.name;
        FORUM_USER.role = u.role ?? null;
        USER.signedIn = true;
        if (!USER.name && u.name) USER.name = u.name;
        apDungSo();
        return FORUM_USER;
      },
    }
  : null;
const forumState = taoTrangThaiDienDan({ wide: false });
const capNhatSoDienDanNav = () => {
  const el = $('#navForum');
  if (!el) return;
  el.textContent = forumState.loaded
    ? `4 chuyên mục · ${forumState.total} chủ đề`
    : '4 chuyên mục · thảo luận';
};
const capNhatNutXoay = () => {
  const isWide = !!forumState.wide;
  const stEl = $('#phoneOrientStatus');
  if (stEl) {
    stEl.textContent = isWide
      ? 'Chế độ xoay ngang · Toàn màn hình rộng'
      : 'Màn hình dọc · Xoay ngang để xem rộng';
  }
  const btn = $('#phoneRotateBtn');
  if (btn) {
    btn.setAttribute('aria-pressed', String(isWide));
    btn.setAttribute(
      'title',
      isWide ? 'Xoay dọc điện thoại về màn hình nhỏ' : 'Xoay ngang điện thoại để mở rộng màn hình',
    );
    const sp = btn.querySelector('span');
    if (sp) sp.textContent = isWide ? 'Xoay dọc thu gọn' : 'Xoay ngang mở rộng';
  }
};
const xoayDienThoai = (sangNgang) => {
  const ph = $('#phone');
  const dangNgang = !!(ph && ph.classList.contains('phone-wide'));
  forumState.wide = !!sangNgang;
  const muonNgang = !!forumState.wide;
  if (ph) ph.classList.toggle('phone-wide', muonNgang);
  capNhatNutXoay();
  if ($('#pvForum')) capNhatForum();
  if (!ph || RM || dangNgang === muonNgang) return;
  if (muonNgang) {
    ph.animate(
      [
        { transform: 'perspective(1200px) rotateZ(90deg) rotateY(-18deg) scale(0.58)' },
        { transform: 'perspective(1200px) rotateZ(-4deg) rotateX(6deg) scale(1.03)', offset: 0.72 },
        { transform: 'none' },
      ],
      { duration: 540, easing: EASE },
    );
  } else {
    ph.animate(
      [
        { transform: 'perspective(1200px) rotateZ(-90deg) rotateY(16deg) scale(1.42)' },
        { transform: 'perspective(1200px) rotateZ(3deg) scale(0.98)', offset: 0.72 },
        { transform: 'none' },
      ],
      { duration: 520, easing: EASE },
    );
  }
};
const capNhatForum = (updateOpts) => {
  if (dead) return;
  const fEl = $('#pvForum');
  if (!fEl) return;
  const optsObj =
    updateOpts === true
      ? { keepSearchFocus: true }
      : updateOpts && typeof updateOpts === 'object'
        ? updateOpts
        : {};
  const prevSearch = optsObj.keepSearchFocus ? fEl.querySelector('#lfSearchIn') : null;
  const selStart = prevSearch ? prevSearch.selectionStart : null;
  const selEnd = prevSearch ? prevSearch.selectionEnd : null;
  const prevScroll = optsObj.scrollTopZero ? 0 : fEl.scrollTop;

  const tenHien = TEN.doc() || USER.name || 'Khách';
  fEl.innerHTML = renderForumMarkup(forumState, tenHien, FORUM_USER);
  wireForumInteractions(
    fEl,
    forumState,
    () => TEN.doc() || USER.name || 'Khách',
    capNhatForum,
    toast,
    xoayDienThoai,
    { api: FORUM_API, onTotalChange: capNhatSoDienDanNav },
  );

  if (optsObj.scrollTopZero) {
    fEl.scrollTop = 0;
  } else if (prevScroll > 0) {
    fEl.scrollTop = prevScroll;
  }
  if (optsObj.keepSearchFocus) {
    const nextSearch = fEl.querySelector('#lfSearchIn');
    if (nextSearch) {
      nextSearch.focus();
      if (selStart != null && selEnd != null) {
        try {
          nextSearch.setSelectionRange(selStart, selEnd);
        } catch {
          /* input không hỗ trợ selection */
        }
      }
    }
  }
};
const taiForumLanDau = async (force = false) => {
  if (!FORUM_API || dead) return;
  if (!force && (forumState.loaded || forumState.loading)) return;
  const req = taiDanhSachBai(forumState, FORUM_API);
  if (route === 'phone' && (opts.tab || 'forum') === 'forum') {
    capNhatForum();
  }
  const res = await req;
  if (dead || res.stale) return;
  capNhatSoDienDanNav();
  if (route === 'phone' && (opts.tab || 'forum') === 'forum') {
    capNhatForum();
  }
};

/* ---------- ambient ---------- */
const stars = $('#stars');
for (let i=0;i<26;i++){ const s=document.createElement('i'); s.className='star'; const x=Math.random()*788, y=10+Math.random()*380; if (x>352&&x<420) continue;
  Object.assign(s.style,{left:x+'px',top:y+'px',animationDelay:(-Math.random()*3.4).toFixed(2)+'s'}); stars.appendChild(s); }
const dropG = $('#dropG');
for (let k=0;k<2;k++){ const g = mk('g',{class:'drops'},dropG); g.style.animationDelay = (-k*0.31)+'s';
  for (let i=0;i<70;i++){ const x=1040+Math.random()*800, y=130+Math.random()*1920, l=26+Math.random()*30;
    mk('line',{x1:x,y1:y,x2:x-6,y2:y+l,stroke:'rgba(220,230,255,.42)','stroke-width':1.6},g); } }
[[$('#sashL'),11,379],[$('#sashR'),23,395]].forEach(([el,a,b])=>[[2,279],[297,613],[631,928]].forEach(([t,u])=>{ const p=document.createElement('div'); p.className='pane'; Object.assign(p.style,{left:a+'px',top:t+'px',width:(b-a)+'px',height:(u-t)+'px'}); el.insertBefore(p, el.querySelector('.gl')); }));
const cityG = $('#cityG');
[[1112,722,34,48],[1282,990,130,100],[1748,902,150,110],[1535,920,30,40],[1580,745,28,38]].forEach(([x,y,w,h],i)=>{
  const d=document.createElement('div'); d.className='city'; Object.assign(d.style,{left:(x-w/2)+'px',top:(y-h/2)+'px',width:w+'px',height:h+'px',animationDelay:(-i*2.3)+'s'}); cityG.appendChild(d); });
const steamG = $('#steamG');
for (let i=0;i<4;i++){ const w=document.createElement('div'); w.className='wisp'; w.style.animationDelay=(i*1.4)+'s'; w.style.left=(-30+(i%2?8:-6))+'px'; steamG.appendChild(w); }
const dustG = $('#dustG');
for (let i=0;i<16;i++){ const m=document.createElement('div'); m.className='mote';
  Object.assign(m.style,{left:(880+Math.random()*380)+'px',top:(960+Math.random()*260)+'px'});
  m.style.setProperty('--d',(7+Math.random()*7).toFixed(1)+'s'); m.style.setProperty('--dl',(-Math.random()*10).toFixed(1)+'s');
  m.style.setProperty('--mx',(Math.random()*60-30).toFixed(0)+'px'); m.style.setProperty('--my',(-20-Math.random()*50).toFixed(0)+'px'); dustG.appendChild(m); }
const BULBS = [[1430, 112], [1012, 116], [1870, 122], [1451, 130], [1405, 138], [1031, 142], [1489, 146], [1823, 150], [1884, 156], [1076, 157], [1358, 162], [1258, 168], [1589, 171], [1004, 172], [1179, 172], [1544, 173], [1768, 173], [1670, 174], [1313, 177], [1138, 181], [1724, 184], [1226, 191], [1638, 192], [1888, 200], [988, 220], [1866, 244], [991, 284], [1885, 303], [1009, 320], [1869, 354], [1011, 359], [1883, 399], [990, 414], [1878, 461], [1000, 466], [988, 504], [1857, 508], [1008, 557], [1881, 567], [995, 610], [1871, 625], [995, 657], [1877, 676], [1861, 714], [1007, 718], [1874, 769], [1004, 774], [1880, 806], [1019, 820], [1872, 874], [1878, 913], [1894, 957], [1892, 1043], [1900, 1068]];
const bulbG = $('#bulbG');
const bulbEls = BULBS.map(([x,y])=>{ const b=document.createElement('div'); b.className='bulb'; Object.assign(b.style,{left:x+'px',top:y+'px'});
  const i=document.createElement('i'); i.style.setProperty('--d',(2.5+Math.random()*3).toFixed(2)+'s'); i.style.setProperty('--dl',(-Math.random()*4).toFixed(2)+'s'); b.appendChild(i); bulbG.appendChild(b); return b; });

/* ---------- time of day ---------- */
const hx = c => [parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)];
const mixC = (a,b,t) => { const A=hx(a),B=hx(b); return `rgb(${A.map((v,i)=>Math.round(v+(B[i]-v)*t)).join(',')})`; };
const lerp = (a,b,t) => a+(b-a)*t;
let TOD = 18, realTime = true;
function sample(h){
  let i=0; while (i<KEYS.length-2 && KEYS[i+1].h<=h) i++;
  const A=KEYS[i], B=KEYS[i+1], t=Math.min(1,Math.max(0,(h-A.h)/(B.h-A.h))), s=t*t*(3-2*t);
  const o={}; for (const k in A){ if (k==='h') continue;
    o[k] = Array.isArray(A[k]) ? A[k].map((c,j)=>mixC(c,B[k][j],s)) : typeof A[k]==='string' ? mixC(A[k],B[k],s) : lerp(A[k],B[k],s); }
  return o;
}
const sg=$('#sgrad'), clB=$('#clB'), clR=$('#clR'), moon=$('#moon'), sun=$('#sun');
function applyTOD(h){
  dongBoMay(h);
  const o = sample(((h%24)+24)%24);
  sg.style.background = `linear-gradient(180deg,${o.sky[0]} 0%,${o.sky[1]} 10%,${o.sky[2]} 41%,${o.sky[3]} 58%,${o.sky[4]} 74%,${o.sky[4]} 100%)`;
  clB.style.background = o.cb; clB.style.opacity = o.ca; clR.style.background = o.cr; clR.style.opacity = o.ra;
  stars.style.opacity = o.star; moon.style.opacity = o.moon; sun.style.opacity = o.sun;
  // Lớp sao / đèn phố đang trong suốt thì DỪNG hoạt ảnh của chúng (scene.css,
  // `.khongSao` / `.khongDenPho`): 23 sao vẫn nhấp nháy giữa ban ngày ở opacity
  // 0, và mỗi hoạt ảnh đang chạy giữ luồng chính dựng khung (đo: riêng nhóm sao
  // ăn ~40% nhịp trống ở CPU 4×). Qua CLASS chứ không gọi .pause(): pause() từ
  // JS ghi đè vĩnh viễn animation-play-state, tức làm hỏng luật .rm/.away.
  app.classList.toggle('khongSao', o.star < 0.02); app.classList.toggle('khongDenPho', o.city < 0.02);
  const hh = ((h%24)+24)%24;
  const mp = ((hh>=18?hh-18:hh+6)/12); moon.style.left = (80+mp*560)+'px'; moon.style.top = (230-Math.sin(mp*Math.PI)*170)+'px';
  const sp = Math.min(1,Math.max(0,(hh-6)/12)); sun.style.left = (120+sp*560)+'px'; sun.style.top = (560-Math.sin(sp*Math.PI)*430)+'px';
  $('#tMul').style.background = o.mul; $('#tMul').style.opacity = o.mo; $('#tDim').style.opacity = o.dim;
  app.style.setProperty('--mulc',o.mul); app.style.setProperty('--mo',o.mo); app.style.setProperty('--dimo',o.dim); app.style.setProperty('--scrc',o.scr); app.style.setProperty('--so',o.so);
  $('#tScr').style.background = o.scr; $('#tScr').style.opacity = o.so;
  $('#lampPool').style.opacity = o.lamp; $('#lampHalo').style.opacity = o.lamp; bulbG.style.opacity = .3 + .7*o.lamp; cityG.style.opacity = o.city;
  const b = 1 - o.mo*0.62 - o.dim*0.7 + o.so*0.5, s = 1 - o.mo*0.25;
  app.style.setProperty('--b', b.toFixed(3)); app.style.setProperty('--s', s.toFixed(3));
  app.classList.toggle('night', o.star > .5);
  const H = Math.floor(hh), M = Math.round((hh-H)*60)%60;
  $('#clockT').textContent = `${String(H).padStart(2,'0')}:${String(M).padStart(2,'0')}`;
  $('#tod').value = hh;
}
const nowH = () => { const d=new Date(); return d.getHours()+d.getMinutes()/60+d.getSeconds()/3600; };
let todAnim = null;
function setTOD(h, animate){
  cancelAnimationFrame(todAnim);
  if (!animate || RM){ TOD = h; applyTOD(TOD); return; }
  let from = TOD, to = h; if (to - from > 12) from += 24; if (from - to > 12) to += 24;
  const t0 = performance.now(), d = 1600;
  (function f(n){ const t=Math.min(1,(n-t0)/d), e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2; TOD = from+(to-from)*e; applyTOD(TOD); if (t<1) todAnim=requestAnimationFrame(f); else TOD=((to%24)+24)%24; })(t0);
}
/* Sáng nút mốc giờ đang chọn; chỉnh tay hay theo giờ thật thì không mốc nào sáng. */
const sangMoc = h => host.querySelectorAll('#demo [data-h]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.h === h)));
function setReal(v){ realTime = v; $('#tReal').setAttribute('aria-pressed',String(v));
  if (v){ sangMoc(null); setTOD(nowH(), true); } }
setInterval(()=>{ if (realTime && !todAnim) { TOD = nowH(); applyTOD(TOD); } }, 30000);

/* clouds drift: position follows the clock, plus a slow live drift.
 *
 * TỪNG LÀ một vòng rAF ghi `transform` MỖI KHUNG để mây trôi 3,5 px/giây.
 * Đo trên production (390×844, CPU 4×, đứng yên): vòng này cùng vòng parallax
 * `pl()` ép luồng chính dựng một khung MỖI vsync, và mỗi khung luồng chính lại
 * tính lại style cho cả ~147 phần tử đang chạy hoạt ảnh CSS (đèn, sao, quầng
 * sáng — chúng chạy trên compositor, nhưng khung nào luồng chính dựng thì vẫn
 * phải lấy mẫu chúng). Kết quả: luồng chính bận 99%, 19 khung chính/giây.
 * Nay là MỘT hoạt ảnh WAAPI `transform` lặp vô hạn — compositor tự chạy, luồng
 * chính không phải làm gì. Vị trí theo giờ trong ngày đi vào `currentTime`
 * (một vòng = 648px = đúng chu kỳ lặp của mask mây), tốc độ khi mở cửa sổ đi
 * vào `playbackRate`. */
const MAY_CHU_KY = 648, MAY_TOC = 3.5, MAY_TOC_MO = 16;
const MAY_MS = MAY_CHU_KY / MAY_TOC * 1000;
const mayAnims = [clB, clR].map((el) => el.animate(
  [{ transform: 'translateX(0px)' }, { transform: `translateX(-${MAY_CHU_KY}px)` }],
  { duration: MAY_MS, iterations: Infinity }));
let mayTOD = TOD;
/** Dời mây theo phần giờ đã đổi kể từ lần trước (90px mỗi giờ, như bản cũ). */
function dongBoMay(h){
  const them = ((h - mayTOD) * 90) / MAY_TOC * 1000; mayTOD = h;
  mayAnims.forEach((a) => { a.currentTime = ((((a.currentTime || 0) + them) % MAY_MS) + MAY_MS) % MAY_MS; });
}
mayAnims.forEach((a) => { a.currentTime = ((TOD * 90) % MAY_CHU_KY) / MAY_TOC * 1000; if (RM) a.pause(); });

/* ---------- layout ---------- */
const L = {s:1, ox:0, oy:0, W:0, H:0, mobile:false, ngang:false, sideLeft:0};
let C = {tx:0, ty:0, k:1};
function dongBoMayChay(){
  const dung = RM || document.hidden || !!route || app.classList.contains('away') || (L.mobile && !L.ngang);
  mayAnims.forEach((a) => { if (dung) a.pause(); else a.play(); });
}
function layout(){
  const W = app.clientWidth, H = app.clientHeight; L.W=W; L.H=H; L.mobile = W <= 820;
  /* ĐIỆN THOẠI XOAY NGANG (thấp ≤ 500px, rộng hơn cao) — port từ `test` c2d3c704. Tấm đáy 52% của bố cục điện thoại
     đè gần hết phòng (667×375: tấm cao 223px), mà xoay ngang thì bề NGANG mới thừa: dùng bố cục máy tính với cột phải
     hẹp 260–320px. `L.mobile` giữ nghĩa "≤ 820px"; cột phải của khổ này ở khối landscape cuối scene.css. */
  L.ngang = W > H && H <= 500;
  if (!L.mobile || L.ngang){
    const side = !L.ngang ? Math.min(380, Math.max(320, W*0.23)) : Math.round(Math.min(320, Math.max(260, W*0.4))); document.documentElement.style.setProperty('--side', side+'px');
    L.sideLeft = W - side - 16;
    let s = H/IH; if (IW*s < W*0.86) s = W*0.86/IW;
    const cL = 495, cR = 2348, avail0 = 6, avail1 = L.sideLeft - 6;
    let ox = (avail0+avail1)/2 - (cL+cR)/2*s;
    if ((cR-cL)*s > avail1-avail0) ox = avail0 - cL*s;
    ox = Math.min(0, ox);
    const oy = Math.min(0, (H - IH*s)*0.8);
    Object.assign(L,{s,ox,oy});
  } else {
    L.sideLeft = W;
    const stageH = H*0.6; const s = Math.max(stageH/IH*1.15, W/IW);
    let ox = W/2 - 1330*s; ox = Math.min(0, Math.max(W - IW*s, ox));
    const oy = Math.min(0, stageH*0.55 - 1150*s);
    Object.assign(L,{s,ox,oy});
  }
  room.style.transform = `translate(${L.ox}px,${L.oy}px) scale(${L.s})`;
  if (route) setCam(focusCam(FOCUS._cur||route)); else setCam({tx:0,ty:0,k:1});
  placeUI();
  dongBoMayChay();
}
function setCam(c){ C = {...c}; cam.style.transform = `translate(${C.tx}px,${C.ty}px) scale(${C.k})`; }
function w2s(x,y,c=C){ return [c.tx + c.k*(L.ox + L.s*x), c.ty + c.k*(L.oy + L.s*y)]; }
function rectS(r,c=C){ const [a,b]=w2s(r[0],r[1],c), [d,e]=w2s(r[2],r[3],c); return {x:a,y:b,w:d-a,h:e-b,cx:(a+d)/2,cy:(b+e)/2}; }
function focusCam(name){
  const [x0,y0,x1,y1] = FOCUS[name]; const cx=(x0+x1)/2, cy=(y0+y1)/2;
  const rw=(x1-x0)*L.s, rh=(y1-y0)*L.s;
  let k = Math.min(L.W*0.42/rw, L.H*0.5/rh); k = Math.max(1.6, Math.min(3.4, k));
  const px = L.ox + L.s*cx, py = L.oy + L.s*cy;
  let tx = L.W/2 - k*px, ty = L.H*0.5 - k*py;
  tx = Math.min(-k*L.ox, Math.max(L.W - k*(L.ox + L.s*IW), tx));
  ty = Math.min(-k*L.oy, Math.max(L.H - k*(L.oy + L.s*IH), ty));
  return {tx, ty, k};
}
function tweenCam(to, dur){
  return new Promise(res=>{
    if (RM || dur<=0){ setCam(to); return res(); }
    const from = {...C}; const W=L.W, H=L.H;
    const c0 = [(W/2-from.tx)/from.k, (H/2-from.ty)/from.k], c1 = [(W/2-to.tx)/to.k, (H/2-to.ty)/to.k];
    const lk0 = Math.log(from.k), lk1 = Math.log(to.k); const t0 = performance.now();
    const ease = t => t<.5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2;
    (function f(now){ let t = Math.min(1,(now-t0)/dur); const e = ease(t);
      const k = Math.exp(lk0+(lk1-lk0)*e); const cx = c0[0]+(c1[0]-c0[0])*e, cy = c0[1]+(c1[1]-c0[1])*e;
      setCam({k, tx: W/2 - k*cx, ty: H/2 - k*cy}); if (t<1) requestAnimationFrame(f); else { setCam(to); res(); } })(t0);
  });
}

/* ---------- labels ---------- */
const tagsEl = $('#tags');
GROUPS.forEach(G=>{ const t=document.createElement('div'); t.className='tag';
  const st = G.state==='done'?'<i>✓ đã học</i>':G.state==='cur'?'<i>đang học</i>':G.state==='lock'?'<i>chưa mở</i>':'';
  t.innerHTML = G.label + st; tagsEl.appendChild(t); G.tag=t; });
const rankTag = document.createElement('div'); rankTag.className='tag'; rankTag.textContent=''; tagsEl.appendChild(rankTag);
function placeUI(){
  GROUPS.forEach(G=>{ const [x,y]=w2s((G.box[0]+G.box[2])/2, G.box[1]); Object.assign(G.tag.style,{left:x+'px',top:y+'px'}); });
  const [px,py] = w2s(1765,1290); Object.assign(rankTag.style,{left:px+'px',top:py+'px'});
  const demo = $('#demo'); demo.style.right = (L.mobile && !L.ngang ? 16 : (L.W - L.sideLeft + 4))+'px'; demo.style.top = (L.ngang ? 12 : 64)+'px';
  const pop = $('#calPop'); const [cx,cy] = w2s(966,560); pop.style.left = Math.min(cx+22, (peeking?L.W-16:L.sideLeft)-(peeking?312:262))+'px'; pop.style.top = Math.max(12,cy)+'px';
  if (notePop.classList.contains('on') && popNote) placeNotePop(popNote);
}

/* ---------- hover: lift the object, light its outline, link the menu ---------- */
function setOn(G, on){
  G.keys.forEach(k=>{ EL[k].classList.toggle('on',on); if (on && typeof napTrong === 'function') napTrong(GEL[k]); GEL[k].classList.toggle('on',on); });
  /* Cửa sổ và tủ sách không có hình cắt rời: lớp sáng của chúng mang `data-g`. */
  if (!G.keys.length) host.querySelectorAll(`[data-g="${G.g}"]`).forEach(g=>{ if (on && typeof napTrong === 'function') napTrong(g); g.classList.toggle('on',on); });
  G.tag.classList.toggle('on', on && !route && !busy);
  if (G.g==='mug' && on){ steamG.classList.add('puff'); setTimeout(()=>steamG.classList.remove('puff'),2400); }
}
function clearHover(){ GROUPS.forEach(G=>setOn(G,false)); host.querySelectorAll('.hl').forEach(m=>m.classList.remove('hl')); }
function menuHL(r, on){ host.querySelectorAll(`[data-go="${r}"]`).forEach(m=>m.classList.toggle('hl',on)); }
GROUPS.forEach(G=>{
  const h=G.hit;
  h.addEventListener('pointerenter',()=>{ if (app.classList.contains('intro') || route || busy || peeking) return; setOn(G,true); menuHL(G.route,true); });
  h.addEventListener('pointerleave',()=>{ setOn(G,false); menuHL(G.route,false); });
  h.addEventListener('focus',()=>{ if (h.matches(':focus-visible')) setOn(G,true); });
  h.addEventListener('blur',()=>setOn(G,false));
  const act = (e)=>{ setOn(G,false); activate(G, e && e.target && e.target.dataset ? e.target.dataset.k : null); };
  h.addEventListener('click',act); h.addEventListener('keydown',e=>{ if (e.key==='Enter'||e.key===' '){ e.preventDefault(); act(); } });
});
/* Mỗi mục bên phải trỏ vào đúng một đồ vật trong phòng. "Học tiếp" trỏ vào tủ
   sách: bài đang học nằm trong cuốn của khoá ấy. */
function lightRoute(r, on){
  const G = GROUPS.find(G=>G.route===(r==='learn'?'courses':r));
  if (G) setOn(G,on);
}
host.querySelectorAll('[data-go]').forEach(b=>{ const r=b.dataset.go;
  b.addEventListener('pointerenter',()=>lightRoute(r,true)); b.addEventListener('pointerleave',()=>lightRoute(r,false));
  /* Mục là liên kết thật (Máy tính, Quán Mây) để trình duyệt tự đi, giữ được mở tab mới. */
  if (b.tagName!=='A') b.addEventListener('click',()=>{ lightRoute(r,false); go(r, r==='phone'?{tab:b.dataset.tab||'forum', pick:'phone'} : r==='practice'?{pick:'notebook'}:{}); }); });
$('#profile').addEventListener('click',()=>go('phone',{tab:'me', pick:'phone'}));
function activate(G, key){
  if (app.classList.contains('intro')) return;
  if (G.route==='window') return toggleWindow();
  if (G.route==='calendar') return peekCal();
  if (G.route==='mug') return sipMug();
  if (G.route==='speaker') return batNhac(!lofi.playing);
  const pk = {phone:'phone', practice:'notebook', achievements: key || G.keys[0]}[G.route];
  go(G.route, Object.assign(G.route==='phone'?{tab:'forum'}:{}, pk?{pick:pk}:{}));
}
/* ---------- toast & calendar ---------- */
let toastT;
function toast(t){ const el=$('#toast'); el.textContent=t; el.classList.add('on'); clearTimeout(toastT); toastT=setTimeout(()=>el.classList.remove('on'),2600); }
const calPath = $('#calPath') || document.createElementNS('http://www.w3.org/2000/svg','path'); const calLen = 100;
calPath.style.strokeDasharray = calLen; calPath.style.strokeDashoffset = calLen;
function drawCal(){ calPath.animate([{strokeDashoffset:calLen},{strokeDashoffset:0}],{duration:RM?1:900,easing:'ease-in-out',fill:'forwards'}); }
function openCal(){ const p=$('#calPop'); placeUI(); p.hidden=false; drawCal(); p.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:RM?1:350,easing:EASE}); }
on(document,'pointerdown',e=>{ const p=$('#calPop'); if (!p.hidden && !p.contains(e.target)){ if (peeking) unpeek(); else p.hidden=true; } });

/* ---------- window & breeze ---------- */
let leafTimer = null;
const GW = GROUPS.find(G=>G.g==='window');
function toggleWindow(force){
  windowOpen = typeof force==='boolean' ? force : !windowOpen;
  app.classList.toggle('open', windowOpen); $('#tWin').setAttribute('aria-pressed', String(windowOpen));
  GW.label = windowOpen ? 'Cửa sổ · Đóng lại' : 'Cửa sổ · Mở để hóng gió'; GW.tag.textContent = GW.label; GW.hit.setAttribute('aria-label',GW.label);
  bulbEls.forEach(b=>b.firstChild.getAnimations().forEach(a=>a.playbackRate = windowOpen?1.7:1));
  mayAnims.forEach((a) => { a.playbackRate = windowOpen ? MAY_TOC_MO / MAY_TOC : 1; });
  clearInterval(leafTimer);
  if (windowOpen && !RM){ leafTimer = setInterval(spawnLeaf, 650); toast('Đã mở cửa sổ. Gió vào phòng rồi.'); }
}
const leafG = $('#leafG');
function spawnLeaf(){
  if (route || document.hidden) return;
  const el = document.createElement('div'); el.className='leaf';
  const pink = Math.random()<.65; el.style.background = pink ? (Math.random()<.5?'#ffc3d4':'#ffd9e3') : (Math.random()<.5?'#9cc58a':'#b9d79a');
  const x = 1120 + Math.random()*640, y = 220 + Math.random()*560; const dx = (Math.random()<.5?-1:1)*(220+Math.random()*520), dy = 420+Math.random()*420;
  const r0 = Math.random()*360, r1 = r0 + (Math.random()<.5?-1:1)*(240+Math.random()*360), sc = 1.4+Math.random()*1.2, d = 5200+Math.random()*2600;
  leafG.appendChild(el);
  el.animate([{transform:`translate(${x}px,${y}px) rotate(${r0}deg) scale(.6)`,opacity:0},
    {transform:`translate(${x+dx*.35}px,${y+dy*.25}px) rotate(${(r0+r1)/2}deg) scale(${sc*.8})`,opacity:.95,offset:.25},
    {transform:`translate(${x+dx*.7}px,${y+dy*.7}px) rotate(${r1-40}deg) scale(${sc})`,opacity:.85,offset:.7},
    {transform:`translate(${x+dx}px,${y+dy}px) rotate(${r1}deg) scale(${sc*1.1})`,opacity:0}],{duration:d,easing:'ease-in-out'}).finished.then(()=>el.remove());
}

/* ---------- sticky-note notifications ---------- */
const SLOTS = [1387,1459,1531,1603], NOTE_TOP = 1152, MAXN = 4;
const notesEl = $('#notes'), notePop = $('#notePop');
let notes = [], poolI = 0, popNote = null, popPinned = false, popT;
function noteEl(n){
  const d = document.createElement('button'); d.className='snote'; d.setAttribute('aria-label', `${n.k}: ${n.t}`);
  d.style.setProperty('--nc', `var(${n.c})`); d.style.setProperty('--rot', (Math.random()*5-2.5).toFixed(1)+'deg');
  d.innerHTML = `<i>${n.ic}</i><i>${n.sh}</i><i>${n.l3||''}</i>`;
  d.addEventListener('pointerenter',()=>{ clearTimeout(popT); if (!popPinned) showPop(n); });
  d.addEventListener('pointerleave',()=>{ if (!popPinned) popT=setTimeout(hidePop,220); });
  d.addEventListener('click',e=>{ e.stopPropagation(); popPinned = true; showPop(n); });
  d.addEventListener('focus',()=>{ if (d.matches(':focus-visible')) showPop(n); });
  return d;
}
function layoutNotes(){ notes.forEach((n,i)=>{ n.el.style.left = SLOTS[SLOTS.length-notes.length+i]+'px'; n.el.style.top = NOTE_TOP+'px'; n.el.style.zIndex = i+1; }); $('#badge').textContent = notes.length; $('#badge').hidden = !notes.length; }
function addNote(n, animate=true){
  n = {...n}; n.el = noteEl(n); notesEl.appendChild(n.el);
  if (notes.length >= MAXN) removeNote(notes[0], true);
  notes.push(n); layoutNotes();
  if (animate && !RM){
    n.el.animate([{transform:'translate(60px,-430px) rotate(38deg) scale(1.9)',opacity:0},
      {transform:'translate(20px,-200px) rotate(-12deg) scale(1.45)',opacity:1,offset:.45},
      {transform:'translate(0,6px) rotate(3deg) scale(1.02,.94)',offset:.82},
      {transform:'none'}],{duration:1150,easing:'cubic-bezier(.3,.7,.3,1)'});
    EL.phone.classList.add('buzz'); setTimeout(()=>EL.phone.classList.remove('buzz'),800);
    $('#bellBtn').animate([{rotate:'0deg'},{rotate:'14deg'},{rotate:'-12deg'},{rotate:'8deg'},{rotate:'0deg'}],{duration:700});
  }
}
function removeNote(n, fromAdd){
  const i = notes.indexOf(n); if (i<0) return; notes.splice(i,1);
  if (popNote===n) hidePop(true);
  const el = n.el; el.style.pointerEvents='none';
  if (RM){ el.remove(); } else {
    el.animate([{transform:'none',opacity:1},{transform:'rotate(-22deg) translate(-6px,4px)',opacity:1,offset:.25},
      {transform:'translate(-60px,330px) rotate(-70deg)',opacity:0}],{duration:1000,easing:'cubic-bezier(.5,0,.75,.4)',fill:'forwards'}).finished.then(()=>el.remove());
  }
  if (!fromAdd) layoutNotes();
}
function nextNote(){ if (!GHI_CHU.length) return; addNote(GHI_CHU[poolI++ % GHI_CHU.length]); }
function placeNotePop(n){
  const r = n.el.getBoundingClientRect(); const w = 268;
  let x = r.left + r.width/2 - w/2; x = Math.max(12, Math.min(x, L.sideLeft - w - 12));
  notePop.style.left = x+'px'; notePop.style.top = Math.max(12, r.top - notePop.offsetHeight - 14)+'px';
}
function showPop(n){
  popNote = n; notes.forEach(m=>m.el.classList.toggle('on', m===n));
  $('#npK').textContent = n.k; $('#npT').textContent = n.t; $('#npB').textContent = n.b;
  const g = $('#npGo'); g.textContent = n.act; g.hidden = false;
  notePop.classList.add('on'); placeNotePop(n);
}
function hidePop(force){ if (popPinned && !force) return; popPinned=false; notePop.classList.remove('on'); notes.forEach(m=>m.el.classList.remove('on')); popNote=null; }
notePop.addEventListener('pointerenter',()=>clearTimeout(popT));
notePop.addEventListener('pointerleave',()=>{ if (!popPinned) popT=setTimeout(hidePop,220); });
$('#npGo').addEventListener('click',()=>{ const n=popNote; if (!n) return; hidePop(true); if (n.go) { removeNote(n); go(n.go[0], {...n.go[1]}); } else removeNote(n); });
$('#npDel').addEventListener('click',()=>{ const n=popNote; if (n) removeNote(n); });
on(document,'pointerdown',e=>{ if (popPinned && !notePop.contains(e.target) && !e.target.closest('.snote')) hidePop(true); });
$('#bellBtn').addEventListener('click',()=>{ if (!notes.length) return toast('Chưa có ghi chú mới');
  notes.forEach((n,i)=>!RM && n.el.animate([{transform:'none'},{transform:'translateY(-10px) rotate(-4deg)'},{transform:'none'}],{duration:500,delay:i*80,easing:EASE}));
  popPinned = true; showPop(notes[notes.length-1]); });

/* ---------- parallax ---------- */
/* TỪNG chạy rAF MỖI KHUNG, mãi mãi — kể cả trên điện thoại, nơi parallax tắt
   (par.tx luôn 0) — và mỗi khung gọi `querySelectorAll('.ui')`. Đó là một nửa
   lý do luồng chính bận 99% khi trang đứng yên (xem chú thích mây ở trên).
   Nay vòng chỉ chạy khi con trỏ vừa đổi đích, và TỰ DỪNG khi đã hội tụ. */
let plId = 0;
function pl(){ plId = 0;
  par.x += (par.tx-par.x)*0.06; par.y += (par.ty-par.y)*0.06;
  const xong = Math.abs(par.tx-par.x) < 0.002 && Math.abs(par.ty-par.y) < 0.002;
  if (xong){ par.x = par.tx; par.y = par.ty; }
  if (!route && !busy){ room.style.translate = `${-par.x*6}px ${-par.y*4}px`;
    clB.style.translate = clR.style.translate = `${(par.x*14).toFixed(1)}px 0`;
    host.querySelectorAll('.ui').forEach(u=>u.style.translate = `${par.x*3}px ${par.y*2}px`); }
  if (!xong) plId = requestAnimationFrame(pl); }
app.addEventListener('pointermove',e=>{ if (RM || L.mobile) return; par.tx = (e.clientX/L.W-.5)*2; par.ty = (e.clientY/L.H-.5)*2;
  if (!plId) plId = requestAnimationFrame(pl); });
/* Sự kiện hoạt ảnh CSS (~38/giây từ ~147 hoạt ảnh lặp) nổi lên listener gốc
   của React — đo được ~30 ms/giây luồng chính ở CPU 4× cho những sự kiện
   không ai nghe. Engine không dùng chúng; chặn ở #app. */
['animationstart','animationiteration','animationend'].forEach((t) => app.addEventListener(t, (e) => e.stopPropagation()));

setInterval(()=>{ if (route || busy || RM || document.hidden) return; $('#phoneGlow').classList.add('ping'); rankTag.classList.add('on');
  setTimeout(()=>{ $('#phoneGlow').classList.remove('ping'); rankTag.classList.remove('on'); }, 3200); }, 23000);

/* ---------- counters ---------- */
const fmt = n => n.toLocaleString('vi-VN');
function countUp(){ host.querySelectorAll('[data-count]').forEach(el=>{ const end=+el.dataset.count; if (RM){ el.textContent=fmt(end); return; }
  const t0=performance.now(), d=1100; (function f(n){ const t=Math.min(1,(n-t0)/d), e=1-Math.pow(1-t,3); el.textContent=fmt(Math.round(end*e)); if(t<1) requestAnimationFrame(f); })(t0); }); }

/* ---------- intro: the lamp clicks on ---------- */
const uiEls = () => [$('#profile'), $('#side'), $('#hint')];
let introAnims = [], introTimer = [], notesStarted = false;
/* Ảnh quầng sáng không được giành đường truyền với ảnh cảnh lúc mở (đo 390px, quay lại lần hai: ~45 ảnh, >400 KB
   tải chung lượt đầu): chờ trang tải xong và máy rảnh. Điện thoại cắt hai bên cảnh nên chỉ tải quầng đang TRONG màn;
   cái ngoài màn tải khi camera lia tới (IntersectionObserver cuối tệp). */
let quangSan = false;
const napAnhQuang = (i) => { i.src = i.dataset.src; i.removeAttribute('data-src'); if (typeof i.decode === 'function') i.decode().catch(() => {}); };
const napTrong = (el) => (el.matches('img[data-src]') ? [el] : el.querySelectorAll('img[data-src]')).forEach(napAnhQuang);
function napQuang(){
  /* Hỏi hình học trực tiếp, không dựa lớp `khuat`: observer có thể chưa kịp báo lúc máy rảnh đầu tiên. */
  const trongMan = (el) => { const r = el.getBoundingClientRect(); return r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight; };
  const chay = () => { quangSan = true; host.querySelectorAll('img[data-src]').forEach(i => { if (trongMan(i.parentElement)) napAnhQuang(i); }); };
  const ranh = () => (window.requestIdleCallback ? requestIdleCallback(chay, { timeout: 800 }) : setTimeout(chay, 300));
  if (document.readyState === 'complete') ranh(); else window.addEventListener('load', ranh, { once: true });
}
function finishIntro(){
  napQuang();
  introAnims.forEach(a=>{ try{ a.cancel(); }catch(e){} }); introAnims=[]; introTimer.forEach(clearTimeout); introTimer=[];
  const dk=$('#dark'); dk.style.opacity=0; dk.style.setProperty('--r','0px');
  app.classList.remove('intro'); placeUI();
  if (!notesStarted){ notesStarted = true; setTimeout(()=>{ if (notes.length<3) nextNote(); }, 5000); setTimeout(()=>{ if (notes.length<4) nextNote(); }, 24000); }
}
function runIntro(){
  if (route) return;
  app.classList.add('intro'); hidePop(true);
  calPath.getAnimations().forEach(a=>a.cancel()); calPath.style.strokeDashoffset = calLen;
  if (RM){ finishIntro(); drawCal(); countUp(); return; }
  const dark=$('#dark'), pool=$('#lampPool'), halo=$('#lampHalo'), scr=$('#screenWrap');
  [dark,pool,halo,scr,...bulbEls,...uiEls(),tagsEl].forEach(e=>e.getAnimations().forEach(a=>a.cancel()));
  dark.style.opacity=1; dark.style.setProperty('--r','-700px');
  const A = (el,k,o) => { const a = el.animate(k,{fill:'both',easing:EASE,...o}); introAnims.push(a); return a; };
  const lf = Math.max(.35, sample(TOD).lamp);
  A(halo,[{opacity:0},{opacity:lf,offset:.2},{opacity:.7*lf,offset:.35},{opacity:lf}],{delay:450,duration:500,easing:'linear'});
  A(pool,[{transform:'scale(.6)'},{transform:'scale(1)'}],{delay:500,duration:900});
  A(dark,[{'--r':'-700px'},{'--r':'420px'}],{delay:500,duration:1100});
  const order = BULBS.map((p,i)=>({i, t: p[1]<205 ? (p[0]-980)/900*0.45 : 0.45 + (p[1]-205)/870*0.55})).sort((a,b)=>a.t-b.t);
  order.forEach((o,n)=>A(bulbEls[o.i],[{opacity:0},{opacity:1}],{delay:1000+n*16,duration:260}));
  A(scr,[{opacity:0},{opacity:.5,offset:.2},{opacity:.2,offset:.35},{opacity:1}],{delay:1500,duration:600,easing:'linear'});
  A(dark,[{opacity:1},{opacity:0}],{delay:1900,duration:900});
  [[ $('#profile'),'translateY(-14px)'],[ $('#side'),'translateX(26px)'],[ $('#hint'),'translateY(14px)']].forEach(([el,t],i)=>
    A(el,[{opacity:0,transform:t},{opacity:1,transform:'none'}],{delay:2150+i*90,duration:800}));
  introTimer.push(setTimeout(countUp,2200));
  introTimer.push(setTimeout(()=>{ drawCal(); finishIntro(); },3100));
}
$('#skip').addEventListener('click',()=>{ finishIntro(); countUp(); drawCal(); });
/* ESC: thoát màn / bỏ qua intro — NHƯNG không khi người học đang GÕ. Panel "Hỏi gợi ý"
 * (`#hintIn`) và ô tên (`#tenIn`) là hai ô gõ của cảnh; Esc trong đó từng gọi `back()` /
 * `finishIntro()` và đá người ta khỏi màn đang nhập dở. Bắt `tagName` chứ không bắt id:
 * ô gõ thứ ba thêm vào sau cũng được che. Phát hiện khi soát nhánh `test` (33834e6). */
function onEscape(e){
  if (e.key!=='Escape' || e.defaultPrevented) return;
  const t = e.target, tag = t && t.tagName ? t.tagName.toLowerCase() : '';
  if (tag==='input' || tag==='textarea' || tag==='select' || (t && t.isContentEditable)) return;
  if (!$('#demo').hidden){ closeDemo(); $('#demoBtn').focus(); return; }
  if (app.classList.contains('intro')){ finishIntro(); countUp(); drawCal(); }
  else if (route) back();
  else if (peeking) unpeek();
  else { $('#calPop').hidden=true; hidePop(true); }
}
on(window,'keydown',onEscape);
/* ---------- nội dung các màn ----------
 * Mọi màn dưới đây dựng từ `CONTENT` (giáo trình thật) và `USER` (số thật hoặc
 * null). Chuỗi nào đến từ SERVER (tên người, tên trong bảng xếp hạng, tên huy
 * hiệu) đều đi qua `esc()` trước khi vào innerHTML — chúng là dữ liệu người
 * dùng nhập được, không phải chữ của mình. */
const page = $('#page');

const modStats = (m) => { const d = m.lessons.filter((l) => l.state === 'done').length, n = m.lessons.length;
  return { d, n, pct: n ? Math.round((d / n) * 100) : 0,
    sub: USER.lessonsDone == null ? `${n} bài` : `${d}/${n} bài đã xong` }; };

function topBar(r){
  return `<div class="top" id="topbar"><button class="back glass" id="backBtn"><svg class="i"><use href="#i-left"/></svg>Góc học</button>
  <nav class="tabs glass" aria-label="Các khu trong phòng">${ROUTES.map(x=>`<button class="tab" data-tab="${x}" ${x===r?'aria-current="page"':''}>${NAMES[x]}</button>`).join('')}</nav>
  <div class="pill dn" title="Bài đã hoàn thành"><svg class="i"><use href="#i-check"/></svg>${USER.lessonsDone == null ? '—' : USER.lessonsDone + '/' + TOTAL}</div>
  <div class="pill xpp" title="Tổng XP"><svg class="i"><use href="#i-bolt"/></svg>${SO(USER.xp)}</div></div>`;
}
/** Khối "chưa có số" dùng chung cho mọi màn cần phiên học. */
function trong(tieu, cau){
  return `<div class="empty glass"><b>${tieu}</b><p>${cau}</p></div>`;
}

function body(r){
  if (r==='practice'){
    /* Luật THẬT của đề ôn chấm ở máy chủ: kho câu ≥ 5 (MIN_POOL, src/quizzes/
       quizzes.service.ts) mà mỗi bài góp 3 câu, nên phải xong 2 bài mới sinh
       được đề. Nói trước điều đó thay vì để người học bấm rồi nhận lỗi 400.
       Đề ôn KHÔNG có trang riêng: nút cũ "Mở trang Ôn tập" dẫn tới `/practice`
       — trang đã bị gỡ ở 070886a — nên ai đủ 2 bài bấm vào là gặp 404 (đo trên
       production 04/11). Đề nằm ở màn tổng kết của bài đã xong (ReviewQuiz),
       nên ở đây NÓI ra chỗ đó, không dựng nút tới một trang không có. */
    const done = USER.lessonsDone;
    const xong = MODULES.flatMap(m=>m.lessons).filter(l=>l.state==='done');
    const moDuoc = done != null && done >= 2;
    return `<div class="pg"><div class="pghead"><div><h1>Ôn tập</h1><p>Câu hỏi lấy từ chính những bài bạn đã xong — xong càng nhiều thì kho câu càng rộng</p></div></div>
    <div class="spread" id="spread"><div class="leafp l"><h3>Mở được chưa?</h3>
      <p class="hw">${done == null ? 'Chưa đọc được tiến độ của bạn, nên chưa biết. Mở một bài học là máy có phiên và chỗ này tự có số.'
        : moDuoc ? `Rồi. Bạn đã xong ${done} bài, đủ để sinh một đề ôn.`
        : `Chưa. Cần xong 2 bài (bạn đang có ${done}) vì mỗi bài chỉ góp 3 câu, mà một đề cần ít nhất 5 câu.`}</p>
      <p class="hw" style="margin-top:12px">Đề ôn nằm ở màn tổng kết — màn cuối — của bài đã xong, ngay trên nút “Hoàn thành”.</p></div>
      <div class="leafp r"><h3>Bài đã xong</h3>
      ${xong.length ? `<ul class="plist">${xong.slice(-6).reverse().map(l=>`<li><span class="s d"></span><span>${esc(l.title)}<small>Bài ${l.no}${l.code?` · ${esc(l.code)}`:''}</small></span><span class="x">+${l.xp||0}</span></li>`).join('')}</ul>`
        : `<p class="hw">${done == null ? (CO_PHIEN ? 'Chưa đọc được tiến độ của bạn.' : 'Chưa có phiên học trên máy này.') : 'Chưa có bài nào. Xong bài đầu tiên là nó hiện ở đây.'}</p>`}
      </div><div class="flip" id="flip"></div></div></div>`;
  }

  if (r==='achievements'){
    const list = USER.badgeList;
    let than;
    if (list == null) than = trong('Chưa đọc được huy hiệu',
      'Huy hiệu gắn với tài khoản. Mở một bài học để máy có phiên, rồi quay lại đây.');
    else if (!list.length) than = trong('Danh mục huy hiệu đang trống',
      'Server trả về danh sách rỗng: chưa có huy hiệu nào được định nghĩa trong hệ thống (bảng danh mục chưa ai ghi vào). Kệ cúp sẽ tự có đồ khi danh mục có dòng đầu tiên.');
    else {
      const rows = [];
      for (let i=0;i<list.length;i+=8) rows.push(list.slice(i,i+8));
      than = `<div class="trophy" id="trophy">${rows.map(row=>`<div class="plank">${row.map(b=>`<div class="bdg${b.unlocked?'':' soon'}" title="${esc(b.name)}"><div class="med bronze">${esc((b.code||'?').slice(0,4))}</div><span>${esc(b.name)}</span></div>`).join('')}</div>`).join('')}<div class="sweep" id="sweep"></div></div>`;
    }
    const mo = list ? list.filter(b=>b.unlocked).length : null;
    return `<div class="pg"><div class="pghead"><div><h1>Thành tựu</h1><p>${list == null ? (USER.signedIn ? 'chưa đọc được' : 'chưa có phiên học') : `${mo}/${list.length} huy hiệu đã mở`}</p></div></div>${than}</div>`;
  }

  if (r==='phone'){
    const t = opts.tab==='rank' ? 'rank' : opts.tab==='me' ? 'me' : 'forum';
    const ten = TEN.doc();
    const hien = ten || USER.name || 'Khách';
    const board = USER.board;
    const me = board ? board.find(e=>e.isMe) : null;
    const isWide = !!forumState.wide;
    return `<div class="pg"><div class="phonewrap"><div class="phone${isWide ? ' phone-wide' : ''}" id="phone"><img class="pframe" src="/goc-hoc/items/page/phone-frame.webp" alt=""><div class="scr"><div class="hd">
      <div class="seg" role="tablist"><button role="tab" data-pt="forum" aria-selected="${t==='forum'}">Diễn đàn</button><button role="tab" data-pt="me" aria-selected="${t==='me'}">Hồ sơ</button><button role="tab" data-pt="rank" aria-selected="${t==='rank'}">Xếp hạng</button></div>
      <div class="phone-orient" id="phoneOrient">
        <span class="lf-orient-status" id="phoneOrientStatus">${isWide ? 'Chế độ xoay ngang · Toàn màn hình rộng' : 'Màn hình dọc · Xoay ngang để xem rộng'}</span>
        <button type="button" class="lf-rotate-btn" id="phoneRotateBtn" aria-pressed="${isWide}" title="${isWide ? 'Xoay dọc điện thoại về màn hình nhỏ' : 'Xoay ngang điện thoại để mở rộng màn hình'}"><svg class="lf-rot-svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="2"/><path d="M10 18h4"/></svg><span>${isWide ? 'Xoay dọc thu gọn' : 'Xoay ngang mở rộng'}</span></button>
      </div></div>
      <div class="pv" id="pvForum" ${t!=='forum'?'hidden':''}>${renderForumMarkup(forumState, hien, FORUM_USER)}</div>
      <div class="pv" id="pvMe" ${t!=='me'?'hidden':''}><div class="prof">
        <div class="who"><span class="a">${esc(hien.trim()[0] || '?').toUpperCase()}</span><div><b>${esc(hien)}</b><small>${USER.signedIn ? 'đang có phiên học' : 'chưa có phiên học trên máy này'}</small></div></div>
        <div class="act prof-account"><h5>Tài khoản</h5>${USER.taiKhoan==='that'
          ? `<a class="btn" href="/login" style="display:inline-flex;align-items:center;min-height:44px">Đăng xuất</a>`
          : `<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn" href="/register" style="display:inline-flex;align-items:center;min-height:44px">Tạo tài khoản</a><a class="btn" href="/login" style="display:inline-flex;align-items:center;min-height:44px">Đăng nhập</a></div><div class="sample" style="padding:8px 0 0">Tạo tài khoản ở đây thì tiến độ đang học được giữ lại.</div>`}</div>
        <div class="prof-prog"><div class="xpb"><i style="width:${PCT}%"></i></div><div class="xpl"><span>${USER.lessonsDone == null ? '— bài' : `${USER.lessonsDone}/${TOTAL} bài`}</span><span>${esc(CONTENT.course.name)}</span></div></div>
        <div class="stats"><div><b>${SO(USER.xp)}</b><small>tổng XP</small></div><div><b>${USER.lessonsDone == null ? '—' : USER.lessonsDone}</b><small>bài đã xong</small></div><div><b>${USER.badges ? USER.badges.done : '—'}</b><small>huy hiệu</small></div><div><b>${USER.rank ? USER.rank.rank : '—'}</b><small>hạng theo XP</small></div></div>
        <div class="act prof-course"><h5>Khoá đang học</h5><div class="rb" style="display:block"><b style="font-size:15px">${esc(CUR ? CUR.m.name : CONTENT.course.name)}</b><div style="margin-top:6px;color:#cbbce8">${CUR ? esc(CUR.l.title) : ''}</div></div></div>
        <div class="sample prof-note">Những ô ghi "—" là số chưa đọc được, không phải số 0.</div>
      </div></div>
      <div class="pv" id="pvRank" ${t!=='rank'?'hidden':''}><div class="rank-layout">
        <div class="rank-side">
          <div class="namebox"><label for="tenIn">Tên hiển thị của bạn</label>
            <div class="nrow"><input id="tenIn" maxlength="24" placeholder="ví dụ: Sơn USTH" value="${esc(ten || '')}"><button class="btn" id="tenSave">Lưu</button></div>
            <small>Tên này chỉ lưu TRONG MÁY BẠN để bạn nhận ra dòng của mình. Backend chưa nhận tên hiển thị, nên người khác vẫn thấy bạn là một tài khoản khách.</small></div>
          ${me ? `<div class="me"><span class="rk">${me.rank}</span><span class="av">${esc((ten || me.name).trim()[0] || '?').toUpperCase()}</span><span>${esc(ten || me.name)}</span><span>${SO(me.value)} XP</span></div>` : ''}
          <div class="sample">Tên của người khác do hệ thống đặt cho tài khoản khách (dạng "Khách XXXX") — chưa ai đặt được tên hiển thị.</div>
        </div>
        <div class="rank-board">
          ${board == null ? trong('Chưa đọc được bảng xếp hạng', 'Bảng xếp hạng gắn với tài khoản. Mở một bài học để máy có phiên, rồi quay lại đây.')
            : !board.length ? trong('Bảng xếp hạng đang trống', 'Server chưa trả về dòng nào.')
            : `<ul class="lb">${board.map(e=>`<li${e.isMe?' class="mine"':''}><span class="rk">${e.rank}</span><span class="av">${esc((e.isMe && ten ? ten : e.name).trim()[0] || '?').toUpperCase()}</span><span>${esc(e.isMe && ten ? ten : e.name)}${e.isMe?' <span class="up">bạn</span>':''}</span><span class="xp2">${SO(e.value)} XP</span></li>`).join('')}</ul>`}
        </div>
      </div></div>
    </div></div></div></div>`;
  }
}

function wirePage(r, fresh){
  if (fresh) $('#backBtn').addEventListener('click', back);
  (fresh ? page : page.querySelector('.stagearea')).querySelectorAll('[data-tab]').forEach(t=>t.addEventListener('click',()=>{ const n=t.dataset.tab; if (n!==route) sibling(n); }));
  const sa = page.querySelector('.stagearea');
  if (r==='phone'){
    const rotBtn = $('#phoneRotateBtn');
    if (rotBtn) {
      rotBtn.addEventListener('click', () => xoayDienThoai(!forumState.wide));
    }
    const fInit = $('#pvForum');
    if (fInit) {
      wireForumInteractions(
        fInit,
        forumState,
        () => TEN.doc() || USER.name || 'Khách',
        capNhatForum,
        toast,
        xoayDienThoai,
        { api: FORUM_API, onTotalChange: capNhatSoDienDanNav },
      );
    }
    if ((opts.tab || 'forum') === 'forum') {
      void taiForumLanDau(true);
    }
    sa.querySelectorAll('[data-pt]').forEach(b=>b.addEventListener('click',()=>{ const t=b.dataset.pt;
      opts.tab = t;
      sa.querySelectorAll('[data-pt]').forEach(x=>x.setAttribute('aria-selected', String(x===b)));
      const pvF = $('#pvForum'), pvM = $('#pvMe'), pvR = $('#pvRank'), ph = $('#phone');
      if (pvF) pvF.hidden = t!=='forum';
      if (pvM) pvM.hidden = t!=='me';
      if (pvR) pvR.hidden = t!=='rank';
      if (ph) ph.classList.toggle('phone-wide', !!forumState.wide);
      capNhatNutXoay();
      if (t === 'forum') {
        capNhatForum();
        void taiForumLanDau(!forumState.loaded || forumState.authRequired);
      }
      const v = t==='forum'?pvF:t==='me'?pvM:pvR;
      if (v && !RM) v.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:280,easing:EASE}); }));
    const inp = $('#tenIn'), nut = $('#tenSave');
    if (inp && nut){
      const luu = ()=>{ const v = inp.value.trim().slice(0,24); TEN.ghi(v);
        toast(v ? `Đã lưu tên hiển thị: ${v}` : 'Đã bỏ tên hiển thị');
        /* Vẽ lại đúng màn đang mở để dòng của mình đổi tên ngay, không phải
           đợi lần mở sau. */
        const cur = page.querySelector('.stagearea'); if (cur){ cur.innerHTML = body('phone'); wirePage('phone', false); }
        /* và cả khung ngoài: tên trên ảnh đại diện phải đổi NGAY, không đợi lần
           mở sau — người vừa đặt tên sẽ đi tìm xem nó hiện ở đâu. */
        apDungSo(); };
      nut.addEventListener('click', luu);
      inp.addEventListener('keydown', e=>{ if (e.key==='Enter'){ e.preventDefault(); luu(); } });
    }
  }
}

/* ---------- transitions ---------- */
const blurHole = $('#blurHole'), blurFull = $('#blurFull'), scrim = $('#scrim');
function anim(el,k,o){ return el.animate(k,{fill:'forwards',easing:EASE,...o}).finished; }
function setHole(r){ const f=FOCUS[r]; const cx=(f[0]+f[2])/2, cy=(f[1]+f[3])/2, rx=(f[2]-f[0])*0.9+60, ry=(f[3]-f[1])*0.9+60;
  const m = `radial-gradient(${rx}px ${ry}px at ${cx}px ${cy}px, transparent 55%, #000 100%)`; blurHole.style.webkitMaskImage = m; blurHole.style.maskImage = m; }
function uiOut(){ const d = RM?1:380;
  return Promise.all([anim($('#side'),[{opacity:1,transform:'none'},{opacity:0,transform:'translateX(40px)'}],{duration:d}),
    anim($('#profile'),[{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-16px)'}],{duration:d}),
    anim($('#hint'),[{opacity:1,transform:'none'},{opacity:0,transform:'translateY(16px)'}],{duration:d}),
    anim(tagsEl,[{opacity:1},{opacity:0}],{duration:d*0.6})]); }
function uiIn(){ const d = RM?1:700; [$('#side'),$('#profile'),$('#hint')].forEach((el,i)=>anim(el,[{opacity:0,transform:i===0?'translateX(30px)':i===1?'translateY(-12px)':'translateY(12px)'},{opacity:1,transform:'none'}],{duration:d,delay:RM?0:i*90}));
  anim(tagsEl,[{opacity:0},{opacity:1}],{duration:d,delay:RM?0:300}); }
/* "Khoá học" là Tủ sách (/bookshelf), không còn màn kệ riêng trong phòng. Cả hai
   đường mở màn (`go` từ phòng, `sibling` từ tab bên trong một màn) đi qua đây.
   Mở bằng `#courses` thì THAY mục history, nếu không nút Back quay lại đúng chỗ
   vừa chuyển đi và bị đẩy tiếp. */
function veTuSach(){
  if (location.hash === '#courses') location.replace('/bookshelf'); else location.assign('/bookshelf');
}
/* "Học tiếp" mở thẳng bài đang gợi ý ở trang bài học. */
function vaoBai(){
  const url = CUR ? lessonHref(CUR.l.no) : CONTENT.course.lessonUrl;
  if (location.hash === '#learn') location.replace(url); else location.assign(url);
}
/* Lộ trình, Máy tính và Quán Mây là trang riêng: lia máy quay tới đồ vật rồi mới chuyển trang. */
const TRANG = { roadmap: '/lo-trinh', computer: '/may-tinh', quanmay: '/quan-may?ds=1' };
async function sangTrang(r){
  if (busy || route || peeking || app.classList.contains('intro')) return; busy = true;
  closeDemo(); $('#calPop').hidden = true; app.classList.add('away'); clearHover(); hidePop(true); room.style.translate='0px 0px';
  uiOut(); await tweenCam(focusCam(r), RM?0:700);
  if (!dead) location.assign(TRANG[r]);
}
/* Bấm Back từ trang vừa mở, trình duyệt có thể trả lại đúng cảnh đang phóng to: đưa phòng về như cũ. */
on(window,'pageshow',e=>{ if (!e.persisted || !busy || route) return;
  setCam({tx:0,ty:0,k:1}); uiIn(); app.classList.remove('away'); busy = false; });
async function go(r, o={}){
  if (r==='courses') return veTuSach();
  if (r==='learn') return vaoBai();
  /* Dấu trang cũ `#roadmap`: thay mục history rồi đi, không thì nút Back đẩy người ta quay lại đây mãi. */
  if (r==='roadmap' && location.hash === '#roadmap') return location.replace(TRANG.roadmap);
  if (TRANG[r]) return sangTrang(r);
  if (busy || route || peeking || app.classList.contains('intro')) return; busy = true; route = r; opts = o; ghiHash(r);
  closeDemo(); $('#calPop').hidden = true; app.classList.add('away'); clearHover(); hidePop(true); HITEL.forEach(h=>h.setAttribute('tabindex','-1')); notesEl.style.pointerEvents='none';
  host.querySelectorAll('.hl').forEach(m=>m.classList.remove('hl')); room.style.translate='0px 0px';
  if (o.pick){
    const lift = pickStart(o.pick); uiOut(); FOCUS._cur = r;
    const p = itemRect(o.pick); const kk = 1.06;
    tweenCam({k:kk, tx:(p.cx)*(1-kk), ty:(p.cy)*(1-kk)}, RM?0:1100);
    anim(blurFull,[{opacity:0},{opacity:1}],{duration:RM?1:700}); anim(scrim,[{opacity:0},{opacity:1}],{duration:RM?1:700});
    await lift; await reveal(r, true); busy = false; return;
  }
  setHole(r); await uiOut();
  const target = focusCam(r); FOCUS._cur = r;
  const p1 = tweenCam(target, RM?0:1000);
  anim(blurHole,[{opacity:0},{opacity:1}],{duration:RM?1:900});
  await p1;
  anim(blurFull,[{opacity:0},{opacity:1}],{duration:RM?1:500}); anim(scrim,[{opacity:0},{opacity:1}],{duration:RM?1:500});
  await reveal(r, true);
  busy = false;
}
async function back(){
  if (busy || !route) return; busy = true; const r = route; ghiHash(null);
  if (opts.pick && PK.k){
    const camBack = tweenCam({tx:0,ty:0,k:1}, RM?0:900);
    const bd = RM?0:(r==='achievements'?500:250);
    anim(blurFull,[{opacity:1},{opacity:0}],{duration:RM?1:700, delay:bd}); anim(scrim,[{opacity:1},{opacity:0}],{duration:RM?1:700, delay:bd});
    if (RM){ page.innerHTML=''; } else { await pickConceal(r); }
    page.innerHTML=''; page.classList.remove('live'); await camBack; pickEnd();
    route = null; placeUI(); uiIn(); app.classList.remove('away'); HITEL.forEach(h=>h.setAttribute('tabindex','0')); notesEl.style.pointerEvents='';
    busy = false; return;
  }
  await conceal(r);
  page.innerHTML=''; page.classList.remove('live');
  anim(blurFull,[{opacity:1},{opacity:0}],{duration:RM?1:500}); anim(scrim,[{opacity:1},{opacity:0}],{duration:RM?1:600});
  const p = tweenCam({tx:0,ty:0,k:1}, RM?0:950); anim(blurHole,[{opacity:1},{opacity:0}],{duration:RM?1:900,delay:RM?0:150});
  await p; route = null; placeUI(); uiIn(); app.classList.remove('away'); HITEL.forEach(h=>h.setAttribute('tabindex','0')); notesEl.style.pointerEvents='';
  busy = false;
}
async function sibling(r, o={}){
  if (r==='courses') return veTuSach();
  if (r==='learn') return vaoBai();
  if (r==='roadmap') return location.assign(TRANG.roadmap);
  if (busy) return; busy = true;
  const dir = ROUTES.indexOf(r) >= ROUTES.indexOf(route) ? -1 : 1;
  const content = page.querySelector('.stagearea');
  await anim(content,[{opacity:1,transform:'none'},{opacity:0,transform:`translateX(${dir*60}px)`}],{duration:RM?1:320});
  if (opts.pick) pickEnd();
  route = r; opts = o; ghiHash(r); setHole(r); FOCUS._cur = r;
  content.remove();
  page.querySelectorAll('.tab').forEach(t=>{ if (t.dataset.tab===r) t.setAttribute('aria-current','page'); else t.removeAttribute('aria-current'); });
  await tweenCam(focusCam(r), RM?0:850);
  await reveal(r, false);
  busy = false;
}

async function reveal(r, fresh){
  if (fresh){ page.innerHTML = topBar(r) + `<div class="stagearea">${body(r)}</div>`; }
  else { const sa = document.createElement('div'); sa.className='stagearea'; sa.innerHTML = body(r); page.appendChild(sa); }
  page.classList.add('live'); wirePage(r, fresh);
  const top = $('#topbar'); if (fresh) anim(top,[{opacity:0,transform:'translateY(-12px)'},{opacity:1,transform:'none'}],{duration:RM?1:600,delay:RM?0:250}); else top.style.opacity=1;
  const sa = page.querySelector('.stagearea');
  if (RM){ await anim(sa,[{opacity:0},{opacity:1}],{duration:200}); return; }
  const head = sa.querySelector('.pghead'); if (head) anim(head,[{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:600,delay:450});
  if (opts.pick && PK.clone){
    await pickHandoff(r, sa);
    if (r==='practice'){ const flip=$('#flip'); await flip.animate([{transform:'rotateY(0deg)'},{transform:'rotateY(-180deg)'}],{duration:900,easing:'cubic-bezier(.45,0,.25,1)',fill:'forwards'}).finished; flip.style.display='none';
      sa.querySelectorAll('.leafp .hw li, .plist li').forEach((li,i)=>li.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:450,delay:i*60,easing:EASE,fill:'backwards'})); }
    if (r==='phone') sa.querySelectorAll('.pv:not([hidden]) .lb li, .pv:not([hidden]) .me, .pv:not([hidden]) .prof > *').forEach((li,i)=>li.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:450,delay:i*55,easing:EASE,fill:'backwards'}));
    if (r==='achievements'){ const tr=$('#trophy'); if (!tr) return; tr.style.opacity=''; await anim(tr,[{opacity:0,transform:'translateY(18px)'},{opacity:1,transform:'none'}],{duration:500});
      const tw = tr.getBoundingClientRect(); $('#sweep').animate([{left:'-30%'},{left:'110%'}],{duration:1300,easing:'ease-in-out',fill:'forwards'});
      sa.querySelectorAll('.bdg:not(.soon) .med').forEach(m=>{ const x=(m.getBoundingClientRect().left - tw.left)/tw.width;
        m.animate([{filter:'brightness(.32) saturate(.3)'},{filter:'brightness(1.5) saturate(1.1)',offset:.4},{filter:'brightness(1) saturate(1)'}],{duration:700,delay:1300*(0.12+x*0.78),fill:'forwards',easing:'ease-out'}); }); }
    return;
  }
  if (r==='practice'){
    const sp = $('#spread'); const s = rectS([1280,1265,1625,1385]); const rr = sp.getBoundingClientRect();
    await sp.animate([{transform:`translate(${s.x-rr.left}px,${s.y-rr.top}px) scale(${s.w/rr.width},${s.h/rr.height})`,opacity:.5},{transform:'none',opacity:1}],{duration:900,easing:EASE,fill:'backwards'}).finished;
    const flip = $('#flip');
    await flip.animate([{transform:'rotateY(0deg)'},{transform:'rotateY(-180deg)'}],{duration:900,easing:'cubic-bezier(.45,0,.25,1)',fill:'forwards'}).finished;
    flip.style.display='none';
    sa.querySelectorAll('.leafp .hw li, .plist li').forEach((li,i)=>li.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:450,delay:i*60,easing:EASE,fill:'backwards'}));
  } else if (r==='achievements'){
    const tr = $('#trophy');
    /* Không có kệ để vẽ: màn Thành tựu đang là khối 'chưa có số' (chưa đọc được
       huy hiệu, hay danh mục rỗng). Bản gốc không bao giờ gặp cảnh này vì nó có
       sẵn 24 huy hiệu viết cứng — ở đây thiếu phép kiểm là một TypeError ngay
       giữa hoạt ảnh và cả màn đứng im. */
    if (!tr){ await anim(sa,[{opacity:0},{opacity:1}],{duration:RM?1:400}); return; }
    await anim(tr,[{opacity:0,transform:'translateY(18px)'},{opacity:1,transform:'none'}],{duration:600});
    const tw = tr.getBoundingClientRect(); const sweepDur = 1300;
    $('#sweep').animate([{left:'-30%'},{left:'110%'}],{duration:sweepDur,easing:'ease-in-out',fill:'forwards'});
    sa.querySelectorAll('.bdg:not(.soon) .med').forEach(m=>{ const x=(m.getBoundingClientRect().left - tw.left)/tw.width;
      m.animate([{filter:'brightness(.32) saturate(.3)'},{filter:'brightness(1.5) saturate(1.1)',offset:.4},{filter:'brightness(1) saturate(1)'}],{duration:700,delay:sweepDur*(0.12+x*0.78),fill:'forwards',easing:'ease-out'}); });
  } else if (r==='phone'){
    const ph = $('#phone'); const s = rectS([1683,1298,1845,1386]); const pr = ph.getBoundingClientRect();
    const k = Math.hypot(s.w,s.h)*0.62/pr.height;
    await ph.animate([{transform:`translate(${s.cx-(pr.left+pr.width/2)}px,${s.cy-(pr.top+pr.height/2)}px) rotate(-60deg) scale(${k})`,opacity:.6},
      {transform:'translateY(-10px) rotate(4deg)',opacity:1,offset:.7},{transform:'none',opacity:1}],{duration:1050,easing:EASE,fill:'backwards'}).finished;
    sa.querySelectorAll('.pv:not([hidden]) .lb li, .pv:not([hidden]) .me, .pv:not([hidden]) .prof > *').forEach((li,i)=>li.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:450,delay:i*55,easing:EASE,fill:'backwards'}));
  }
}
async function conceal(r){
  const sa = page.querySelector('.stagearea'); const top = $('#topbar');
  if (RM){ page.style.opacity=0; await new Promise(res=>setTimeout(res,120)); page.style.opacity=''; return; }
  anim(top,[{opacity:1},{opacity:0}],{duration:300});
  const f = rectS(FOCUS[FOCUS._cur || r]); const box = sa.getBoundingClientRect();
  await anim(sa,[{opacity:1,transform:'none'},{opacity:0,transform:`translate(${f.cx-box.left-box.width/2}px,${f.cy-box.top-box.height/2}px) scale(.25)`}],{duration:520,easing:'cubic-bezier(.6,0,.4,1)'});
}

/* ---------- hint ---------- */
let qi = 0;
$('#hintForm').addEventListener('submit',e=>{ e.preventDefault(); const r=$('#reply'); r.hidden=false;
  r.innerHTML = `<b>Gợi ý</b><br>${QS[qi++%QS.length]}`; $('#hintIn').value='';
  r.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:RM?1:450,easing:EASE}); });


/* ---------- pick up (light objects) ---------- */
const heldEl = $('#held');
const HELD_IMG = {mug:'mug', cupTop:'cupTop', cupLow:'cupLow', medalTop:'medalTop', medalLow:'medalTop', medalHang:'medalHang'};
const PK = {clone:null, k:null, extra:[]};
const LIFT = 'translateY(-14px) scale(1.05)';
function itemRect(k, c=C){ const [x,y,w,h] = DATA.meta[k]; return rectS([x,y,x+w,y+h], c); }
function makeClone(k, c=C){
  const r = itemRect(k, c); const d = document.createElement('div'); d.className = 'pclone';
  Object.assign(d.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});
  d.innerHTML = `<img src="/goc-hoc/items/${k}.webp" alt="">`; heldEl.appendChild(d); return d;
}
function hideItem(k, on){ [EL[k],GEL[k]].forEach(e=>{ if (e) e.style.visibility = on ? 'hidden' : ''; }); }
function pickStart(k){
  PK.k = k; PK.clone = makeClone(k); hideItem(k, true);
  if (RM) return Promise.resolve();
  return PK.clone.animate([{transform:'none', filter:'drop-shadow(0 0 0 rgba(0,0,0,0))'},{transform:LIFT, filter:'drop-shadow(0 18px 14px rgba(10,5,20,.45))'}],
    {duration:320, easing:EASE, fill:'forwards'}).finished;
}
/* clone flies into a page element; the element grows out of it */
async function flyInto(target, rot, dur=950){
  const cl = PK.clone; if (!cl){ return; }
  const s = cl.getBoundingClientRect(), t = target.getBoundingClientRect();
  const dx = t.left+t.width/2-(s.left+s.width/2), dy = t.top+t.height/2-(s.top+s.height/2);
  const sc = Math.min(t.width/s.width, t.height/s.height);
  const lift = LIFT;
  const prevO = target.style.transformOrigin; target.style.transformOrigin = '50% 50%';
  const a1 = cl.animate([{transform:lift, opacity:1},{opacity:1, offset:.28},{transform:`translate(${dx}px,${dy}px) ${lift} scale(${sc*.85})`, opacity:0, offset:.6},{transform:`translate(${dx}px,${dy}px) ${lift} scale(${sc})`, opacity:0}],
    {duration:dur, easing:EASE, fill:'forwards'});
  const a2 = target.animate([{transform:`translate(${-dx}px,${-dy}px) scale(${1/sc}) ${rot}`, opacity:0},{opacity:0, offset:.22},{opacity:1, offset:.55},{transform:'none', opacity:1}],
    {duration:dur, easing:EASE, fill:'backwards'});
  await Promise.all([a1.finished, a2.finished]); target.style.transformOrigin = prevO;
}
/* page element shrinks back into the object, which then lands in its spot */
async function flyBack(target, rot, dur=800){
  const k = PK.k; const home = itemRect(k, {tx:0,ty:0,k:1});
  const cl = makeClone(k, {tx:0,ty:0,k:1}); PK.clone?.remove(); PK.clone = cl;
  const t = target ? target.getBoundingClientRect() : {left:L.W/2-home.w,top:L.H/2-home.h,width:home.w*2,height:home.h*2};
  const dx = t.left+t.width/2-(home.x+home.w/2), dy = t.top+t.height/2-(home.y+home.h/2);
  const sc = Math.min(t.width/home.w, t.height/home.h); const lift = LIFT;
  if (target){ target.style.transformOrigin = '50% 50%';
    target.animate([{transform:'none', opacity:1},{opacity:1, offset:.35},{transform:`translate(${-dx}px,${-dy}px) scale(${1/sc}) ${rot}`, opacity:0}],{duration:dur, easing:'cubic-bezier(.55,0,.25,1)', fill:'forwards'}); }
  await cl.animate([{transform:`translate(${dx}px,${dy}px) ${lift} scale(${sc})`, opacity:0},{opacity:0, offset:.35},{opacity:1, offset:.6},{transform:lift, opacity:1, offset:.82},{transform:'none', opacity:1}],
    {duration:dur+380, easing:'cubic-bezier(.55,0,.25,1)', fill:'forwards'}).finished;
}
function pickEnd(){ if (PK.k) hideItem(PK.k, false); PK.clone?.remove(); PK.extra.forEach(e=>e.remove()); PK.clone=null; PK.extra=[]; PK.k=null; }
function heldImg(k, h){
  const im = document.createElement('img'); im.className='pheld'; im.src = `/goc-hoc/items/held/${HELD_IMG[k]}.webp`; im.alt='';
  const [nw,nh] = {mug:[700,720],cupTop:[607,720],cupLow:[547,720],medalTop:[438,720],medalHang:[333,720]}[HELD_IMG[k]];
  const w = h*nw/nh; Object.assign(im.style,{left:(L.W/2-w/2)+'px',top:(L.H*0.47-h/2)+'px',width:w+'px',height:h+'px'});
  heldEl.appendChild(im); PK.extra.push(im); return im;
}
async function pickHandoff(r, sa){
  const k = PK.k;
  if (r==='phone'){ await flyInto($('#phone'), 'rotateX(55deg) rotateZ(-28deg)'); PK.clone.remove(); PK.clone=null; return; }
  if (r==='practice'){ await flyInto($('#spread'), 'rotateX(60deg) rotateZ(-3deg)'); PK.clone.remove(); PK.clone=null; return; }
  if (r==='achievements'){
    const h = Math.min(L.H*0.5, 400); const im = heldImg(k, h);
    sa.querySelectorAll('.pghead,#trophy').forEach(e=>e.style.opacity=0);
    await flyInto(im, '', 900);
    sa.querySelectorAll('.pghead').forEach(e=>{ e.style.opacity=''; e.animate([{opacity:0},{opacity:1}],{duration:500}); }); PK.clone.remove(); PK.clone=null;
    im.style.setProperty('--m', `url(/goc-hoc/items/held/${HELD_IMG[k]}.webp)`); im.classList.add('shiny');
    await im.animate([{transform:'perspective(900px) rotateY(0)'},{transform:'perspective(900px) rotateY(22deg)', offset:.3},{transform:'perspective(900px) rotateY(-16deg)', offset:.65},{transform:'perspective(900px) rotateY(0)'}],{duration:1300, easing:'ease-in-out'}).finished;
    im.animate([{transform:'none', opacity:1},{transform:'translateY(-30px) scale(.55)', opacity:0}],{duration:520, easing:EASE, fill:'forwards'});
    return;
  }
}
async function pickConceal(r){
  const sa = page.querySelector('.stagearea'); const top = $('#topbar'); anim(top,[{opacity:1},{opacity:0}],{duration:300});
  if (r==='phone'){ sa.querySelectorAll('.pghead').forEach(h=>h.style.opacity=0); await flyBack($('#phone'), 'rotateX(55deg) rotateZ(-28deg)'); return; }
  if (r==='practice'){ sa.querySelectorAll('.pghead').forEach(h=>anim(h,[{opacity:1},{opacity:0}],{duration:250})); await flyBack($('#spread'), 'rotateX(60deg) rotateZ(-3deg)'); return; }
  if (r==='achievements'){
    anim(sa,[{opacity:1},{opacity:0}],{duration:300});
    const h = Math.min(L.H*0.5, 400); const im = heldImg(PK.k, h);
    await im.animate([{transform:'translateY(-30px) scale(.55)', opacity:0},{transform:'none', opacity:1}],{duration:420, easing:EASE, fill:'forwards'}).finished;
    await flyBack(im, ''); return;
  }
}
/* the mug is picked up for a sip, then put back. The break comes with the lofi music
   and a reminder after the five minutes its label promises. */
let henNghi;
async function sipMug(){
  if (busy || route || app.classList.contains('intro')) return; busy = true;
  batNhac(true); /* phải gọi ngay trong cú bấm, trước mọi `await` */
  clearTimeout(henNghi); henNghi = setTimeout(()=>toast('Hết 5 phút nghỉ. Học tiếp nhé!'), 5*60*1000);
  app.classList.add('away'); clearHover(); hidePop(true); closeDemo();
  await pickStart('mug');
  anim(blurFull,[{opacity:0},{opacity:.85}],{duration:RM?1:600}); anim(scrim,[{opacity:0},{opacity:.55}],{duration:RM?1:600});
  const im = heldImg('mug', Math.min(L.H*0.42, 340)); im.style.top = (L.H*0.56 - Math.min(L.H*0.42,340)/2)+'px';
  await flyInto(im, 'rotateX(25deg)', RM?1:850); PK.clone.remove(); PK.clone=null;
  if (!RM){
    const st = document.createElement('div'); st.className='psteam'; const r = im.getBoundingClientRect();
    Object.assign(st.style,{left:(r.left+r.width*0.42)+'px', top:(r.top-30)+'px'}); st.innerHTML='<i></i><i></i><i></i>'; heldEl.appendChild(st); PK.extra.push(st);
    im.style.transformOrigin = '30% 80%';
    await im.animate([{transform:'none'},{transform:'translate(-10px,-34px) rotate(-17deg)', offset:.35},{transform:'translate(-10px,-34px) rotate(-19deg)', offset:.6},{transform:'none'}],{duration:1500, easing:'ease-in-out'}).finished;
  }
  toast(lofi.playing ? 'Nghỉ 5 phút nhé. Nhạc lofi đang phát.' : 'Nghỉ 5 phút nhé.');
  anim(blurFull,[{opacity:.85},{opacity:0}],{duration:RM?1:700, delay:RM?0:200}); anim(scrim,[{opacity:.55},{opacity:0}],{duration:RM?1:700, delay:RM?0:200});
  if (RM){ pickEnd(); } else { await flyBack(im, 'rotateX(25deg)', 700); pickEnd(); }
  app.classList.remove('away'); busy = false;
}

/* ---------- zoom in (wall / bulky objects): the calendar ---------- */
function bigCal(){
  const h = Math.min(L.H*0.8, 660), w = h*CAL.src.w/CAL.src.h; const d = document.createElement('div'); d.className='pcal';
  Object.assign(d.style,{left:Math.max(16, L.W*0.44 - w/2 - 150)+'px', top:(L.H/2 - h/2)+'px', width:w+'px', height:h+'px'});
  const p0 = CAL.src.pic.slice(0,2), p1 = CAL.src.pic.slice(2); const sx = w/CAL.src.w;
  d.innerHTML = `<img src="/goc-hoc/items/page/calendar.webp" alt=""><svg viewBox="0 0 ${CAL.src.w} ${CAL.src.h}">${calSVG(CAL.src.cells, CAL.src.labels, CAL.src.cw, CAL.src.cw*0.3, false)}</svg>
    <div class="bnote" style="left:${(p0[0]+(p1[0]-p0[0])*0.2)*sx}px;top:${(p0[1]+(p1[1]-p0[1])*0.22)*sx}px;width:${(p1[0]-p0[0])*0.6*sx}px;height:${(p1[1]-p0[1])*0.56*sx}px"><svg viewBox="0 0 24 24"><path d="m5 12 4.5 4.5L19 7"/></svg><div><b>${CAL_NOTE.to}</b><small>${CAL_NOTE.nho}</small></div></div>`;
  heldEl.appendChild(d); return d;
}
let peeking = false;
async function peekCal(){
  if (busy || route || peeking || app.classList.contains('intro')) return; busy = true; peeking = true;
  app.classList.add('away'); clearHover(); hidePop(true); closeDemo(); room.style.translate='0px 0px';
  uiOut(); setHole('calendar');
  anim(blurHole,[{opacity:0},{opacity:1}],{duration:RM?1:900});
  await tweenCam(focusCam('calendar'), RM?0:950);
  const big = bigCal(); PK.extra.push(big);
  anim(blurFull,[{opacity:0},{opacity:1}],{duration:RM?1:500}); anim(scrim,[{opacity:0},{opacity:.6}],{duration:RM?1:500});
  const r = itemRect('calendar'), t = big.getBoundingClientRect(); hideItem('calendar', true);
  await big.animate([{transform:`translate(${r.x-t.left}px,${r.y-t.top}px) scale(${r.w/t.width})`, transformOrigin:'0 0'},{transform:'translateY(-14px) rotate(-1.5deg)', transformOrigin:'0 0', offset:.7},{transform:'none', transformOrigin:'0 0'}],{duration:RM?1:850, easing:EASE, fill:'backwards'}).finished;
  big.querySelectorAll('.ring').forEach((p,i)=>p.animate([{strokeDashoffset:100},{strokeDashoffset:0}],{duration:RM?1:380, delay:RM?0:i*90, easing:'ease-out', fill:'backwards'}));
  const pop = $('#calPop'); pop.classList.add('peek'); pop.hidden = false;
  const bt = big.getBoundingClientRect(); pop.style.left = Math.min(bt.right+20, L.W-320)+'px'; pop.style.top = (bt.top+bt.height*0.42)+'px';
  pop.animate([{opacity:0, transform:'translateX(-14px) scale(.96)'},{opacity:1, transform:'none'}],{duration:RM?1:450, delay:RM?0:500, easing:EASE, fill:'backwards'});
  busy = false;
}
async function unpeek(){
  if (!peeking || busy) return; busy = true; const pop = $('#calPop');
  await pop.animate([{opacity:1},{opacity:0}],{duration:RM?1:200}).finished; pop.hidden = true; pop.classList.remove('peek');
  const big = heldEl.querySelector('.pcal');
  anim(blurFull,[{opacity:1},{opacity:0}],{duration:RM?1:500}); anim(scrim,[{opacity:.6},{opacity:0}],{duration:RM?1:500});
  if (big){ const r = itemRect('calendar'), t = big.getBoundingClientRect();
    await big.animate([{transform:'none', transformOrigin:'0 0'},{transform:`translate(${r.x-t.left}px,${r.y-t.top}px) scale(${r.w/t.width})`, transformOrigin:'0 0'}],{duration:RM?1:650, easing:'cubic-bezier(.55,0,.25,1)', fill:'forwards'}).finished; }
  pickEnd(); hideItem('calendar', false);
  anim(blurHole,[{opacity:1},{opacity:0}],{duration:RM?1:800});
  await tweenCam({tx:0,ty:0,k:1}, RM?0:900);
  uiIn(); app.classList.remove('away'); placeUI(); peeking = false; busy = false;
}

/* ---------- scene settings ---------- */
const demo = $('#demo'), demoBtn = $('#demoBtn');
function closeDemo(){ demo.hidden = true; demoBtn.setAttribute('aria-expanded','false'); }
demoBtn.addEventListener('click',e=>{ e.stopPropagation(); demo.hidden = !demo.hidden; demoBtn.setAttribute('aria-expanded', String(!demo.hidden)); placeUI(); });
on(document,'click',e=>{ if (!demo.hidden && !demo.contains(e.target) && !demoBtn.contains(e.target)) closeDemo(); });
function tog(btn, fn){ btn.addEventListener('click',()=>{ const v = btn.getAttribute('aria-pressed')!=='true'; btn.setAttribute('aria-pressed',String(v)); fn(v); }); }
$('#demoX').addEventListener('click',()=>{ closeDemo(); demoBtn.focus(); });
$('#tod').addEventListener('input',e=>{ if (realTime) setReal(false); sangMoc(null); cancelAnimationFrame(todAnim); TOD = +e.target.value; applyTOD(TOD); });
demo.querySelectorAll('[data-h]').forEach(b=>b.addEventListener('click',()=>{ setReal(false); sangMoc(+b.dataset.h); setTOD(+b.dataset.h, true); }));
$('#tReal').addEventListener('click',()=>setReal(!realTime));
$('#tWin').addEventListener('click',()=>toggleWindow());
tog($('#tRain'), v=>app.classList.toggle('rain',v));
const tRm = $('#tRm'); tRm.setAttribute('aria-pressed',String(RM));
function datRM(v){ RM=v; tRm.setAttribute('aria-pressed',String(v)); app.classList.toggle('rm',v); if (v) clearInterval(leafTimer); dongBoMayChay(); }
tog(tRm, datRM);
on(rmMQ, 'change', e => datRM(e.matches));
// Giao diện của BÀI HỌC (không phải của cảnh này): chỉ ghi lựa chọn, bài học và trang khoá
// học đọc nó khi mở. Nguồn sự thật là `lib/giao-dien.ts` — cùng nơi script trước-paint đọc.
const tTv = $('#tTv'); tTv.setAttribute('aria-pressed',String(docGiaoDien()==='thien-van')); tog(tTv, v=>datGiaoDien(v?'thien-van':'lofi'));
$('#tIntro').addEventListener('click',()=>{ closeDemo(); runIntro(); });
/* ---------- nhạc lofi: loa trên bệ cửa và nút ở cột phải cùng điều khiển một bản ---------- */
const LOA = GROUPS.find(G=>G.g==='speaker');
function veNhac(){
  const dang = lofi.playing;
  $('#music').classList.toggle('playing', dang); app.classList.toggle('coNhac', dang);
  $('#musicBtn').innerHTML = `<svg class="i"><use href="#i-${dang?'pause':'play'}"/></svg>`;
  $('#musicBtn').setAttribute('aria-label', dang?'Tắt nhạc lofi':'Phát nhạc lofi');
  $('#musicTxt').textContent = dang ? 'Nhạc lofi · đang phát' : 'Nhạc lofi · đang tắt';
  LOA.label = dang ? 'Loa · Tắt nhạc lofi' : 'Loa · Bật nhạc lofi'; LOA.tag.textContent = LOA.label; LOA.hit.setAttribute('aria-label', LOA.label);
}
function batNhac(bat){
  if (bat && !lofi.start()) toast('Trình duyệt này không phát được nhạc.');
  if (!bat) lofi.stop();
  veNhac();
}
$('#musicBtn').addEventListener('click',()=>batNhac(!lofi.playing));
$('#music').addEventListener('pointerenter',()=>lightRoute('speaker',true));
$('#music').addEventListener('pointerleave',()=>lightRoute('speaker',false));
veNhac();
on(document,'visibilitychange',()=>{ app.classList.toggle('away', document.hidden || !!route); dongBoMayChay(); });


/* ---------- điền số vào khung ----------
 * Markup của SHELL_HTML để trống mọi chỗ có số. Hàm này là chỗ DUY NHẤT điền
 * vào, nên muốn biết "con số kia ở đâu ra" thì chỉ phải đọc một hàm.
 * Luật: `null` ⇒ in "—" và nói rõ "chưa có phiên học"; không bao giờ in 0 thay
 * cho một số chưa đọc được. */
function apDungSo(){
  const T = (id, txt) => { const e = $('#'+id); if (e) e.textContent = txt; };
  const ten = TEN.doc();
  const hien = ten || USER.name || 'Khách';
  T('uInitial', (hien.trim()[0] || '?').toUpperCase());
  T('uName', hien);
  T('uXpText', USER.xp == null ? (CO_PHIEN ? 'chưa đọc được' : 'chưa có phiên học') : `${SO(USER.xp)} XP · đã xong ${USER.lessonsDone ?? 0}/${TOTAL} bài`);
  const bar = $('#uXpBar'); if (bar) bar.style.width = (USER.xp == null ? 0 : PCT) + '%';
  const ring = $('#avaRing'); if (ring) ring.setAttribute('stroke-dasharray', `${(PCT/100*150.8).toFixed(1)} 150.8`);
  T('pillDone', USER.lessonsDone == null ? '—' : `${USER.lessonsDone}/${TOTAL}`);
  T('pillXp', SO(USER.xp));
  T('pillBadge', USER.badges ? String(USER.badges.done) : '—');
  /* Hàng đăng nhập: người đã có tài khoản thật thì ẩn (họ đăng xuất trong hồ sơ). */
  const acc = $('#accRow'); if (acc) acc.hidden = USER.taiKhoan === 'that';
  /* Thẻ hồ sơ góc trái trên: CHỈ tài khoản thật. Phiên khách (@guest.local, tự tạo khi mở bài học) cũng là
     "có phiên", nên trước đây thẻ in "Khách DB8F · 0 XP · đã xong 0/179 bài" như một hồ sơ thật cho người
     chưa đăng nhập (chủ dự án báo 02/12/2026). Người chưa đăng nhập đã có hàng Đăng nhập / Tạo tài khoản. */
  const prof = $('#profile'); if (prof) prof.hidden = USER.taiKhoan !== 'that';

  T('heroEyebrow', CUR ? CUR.m.name : CONTENT.course.name);
  T('heroTitle', USER.lessonsDone ? 'Học tiếp' : 'Bắt đầu học');
  T('heroSub', CUR ? `Bài ${CUR.l.no}/${TOTAL} · ${CUR.l.title}` : '');
  T('heroPct', USER.lessonsDone == null ? '—' : PCT + '%');
  const hp = $('#heroProg'); if (hp) hp.style.width = (USER.lessonsDone == null ? 0 : PCT) + '%';

  T('navRoadmap', 'Học theo nghề: Backend');
  T('navCourses', 'Tủ sách: Python · SQL · Machine Learning');
  T('navPractice', USER.lessonsDone == null ? 'Câu hỏi lấy từ bài đã xong' : `Kho câu từ ${USER.lessonsDone} bài đã xong`);
  // "Chưa có phiên" KHÁC "có phiên mà đọc hỏng": người mở trang lần đầu từng
  // thấy "chưa đọc được" ở hai ô này — đọc ra là trang hỏng, trong khi máy chủ
  // chưa hề được hỏi (laySo() trả sớm khi không có phiên).
  const chuaDoc = USER.signedIn ? 'chưa đọc được' : 'chưa có phiên học';
  T('navAchv', USER.badges ? `${USER.badges.done}/${USER.badges.total} huy hiệu` : chuaDoc);
  T('navRank', USER.rank ? `Hạng ${USER.rank.rank} theo XP` : chuaDoc);

  T('courseDone', USER.lessonsDone == null ? '—' : `${USER.lessonsDone}/${TOTAL} bài`);
  const cp = $('#courseProg'); if (cp) cp.style.width = (USER.lessonsDone == null ? 0 : PCT) + '%';
  T('courseNote', USER.lessonsDone == null
    ? (CO_PHIEN ? 'Chưa đọc được tiến độ: máy chủ có thể đang thức dậy. Tải lại sau ít giây.' : 'Chưa có phiên học trên máy này, nên chưa có tiến độ. Mở một bài là có.')
    : `Đang ở học phần ${CUR ? CUR.m.short : '—'}.`);
  T('courseName', CONTENT.course.name);
  T('courseSub', CUR ? `Bài tiếp theo: ${CUR.l.title}` : '');
  const cl = $('#courseLink'); if (cl) cl.href = '/bookshelf/python';
  // Link góp ý: chỉ hiện khi trang (server) đưa xuống một địa chỉ đã qua
  // feedbackHref(). Không có thì GIỮ `hidden` — đặt biến môi trường rỗng là
  // cố ý tắt nút, không được rơi về một địa chỉ đoán.
  const fb = $('#fbLink'); if (fb && state.feedback) { fb.href = state.feedback; fb.hidden = false; }

  T('calPopT', new Date().toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' }));
  /* Lịch chỉ khoanh hôm nay: API trả đúng một con số `streak`, không trả tập
     ngày đã học, nên không vẽ được ngày nào khác mà không bịa. */
  T('calPopB', USER.lessonsDone == null
    ? (CO_PHIEN ? 'Chưa đọc được tiến độ, nên lịch chỉ khoanh hôm nay.' : 'Chưa có phiên học, nên lịch chỉ khoanh hôm nay.')
    : `Đã xong ${USER.lessonsDone}/${TOTAL} bài. Lịch chỉ khoanh hôm nay — hệ thống chưa lưu ngày học của từng bài.`);
  if (rankTag) rankTag.textContent = USER.rank ? `Hạng ${USER.rank.rank} theo XP` : CO_PHIEN ? 'Xếp hạng · chưa đọc được' : 'Xếp hạng · chưa có phiên';
}

/* ---------- giấy nhớ: dựng từ số THẬT ----------
 * Bản gốc có sáu ghi chú mẫu ("Bạn vừa tăng 2 bậc", "Còn 2 ngày cho Đệ quy"…).
 * Không một thông báo nào trong đó có nguồn dữ liệu, nên cả sáu đi; thay bằng
 * hai–ba mẩu dựng từ chính giáo trình và tiến độ. */
const GHI_CHU = (() => {
  const ra = [];
  if (CUR) ra.push({ ic: 'Bài ' + CUR.l.no, sh: CUR.m.short, l3: CUR.l.minutes ? CUR.l.minutes + ' phút' : '',
    k: 'Bài tiếp theo', t: CUR.l.title,
    b: `${CUR.m.name}. ${CUR.l.minutes ? CUR.l.minutes + ' phút' : ''}${CUR.l.xp ? ` · +${CUR.l.xp} XP` : ''}.`,
    act: 'Xem bài', go: ['learn', {}], c: '--note-y' });
  ra.push(USER.lessonsDone == null
    ? { ic: '—', sh: 'Tiến độ', l3: 'chưa rõ', k: 'Tiến độ', t: 'Chưa đọc được tiến độ',
        b: CO_PHIEN ? 'Máy chủ chưa trả số của bạn, có thể nó đang thức dậy. Tải lại trang sau ít giây.' : 'Máy này chưa có phiên học, nên không con số nào về bạn được hiện ra. Mở một bài học là có.',
        act: 'Xem khoá học', go: ['courses', {}], c: '--note-b' }
    : { ic: `${USER.lessonsDone}/${TOTAL}`, sh: 'Tiến độ', l3: PCT + '%', k: 'Khoá đang học',
        t: `Đã xong ${USER.lessonsDone}/${TOTAL} bài`,
        b: `${CONTENT.course.name}. Lộ trình nghề cho biết nên học gì tiếp theo.`,
        act: 'Xem lộ trình', go: ['roadmap', {}], c: '--note-g' });
  if (USER.rank) ra.push({ ic: '#' + USER.rank.rank, sh: 'Xếp hạng', l3: SO(USER.rank.value) + ' XP',
    k: 'Bảng xếp hạng', t: `Bạn đang hạng ${USER.rank.rank}`,
    b: 'Xếp theo tổng XP. Tên hiển thị đặt được ngay trong màn này.',
    act: 'Xem xếp hạng', go: ['phone', { tab: 'rank' }], c: '--note-p' });
  return ra;
})();

/* ---------- boot ---------- */
TOD = nowH(); applyTOD(TOD);
apDungSo();
GHI_CHU.slice(0, 2).forEach(n => addNote(n, false)); poolI = Math.min(2, GHI_CHU.length);
on(window,'resize', layout);
layout();
/* Điện thoại cắt hai bên cảnh: đo 28/11/2026 ở 390px, 93/127 hoạt ảnh đang chạy nằm NGOÀI màn (đèn dây, quầng sáng,
   sao) mà luồng chính vẫn tính lại style cho chúng mỗi khung. Tạm dừng cái ngoài màn; camera lia tới thì observer tự
   cho chạy lại. */
if (window.IntersectionObserver){
  const ngoaiMan = new IntersectionObserver(ds => ds.forEach(d => { d.target.classList.toggle('khuat', !d.isIntersecting); if (d.isIntersecting && quangSan) napTrong(d.target); }));
  host.querySelectorAll('.bulb i, .glowi, .star').forEach(el => ngoaiMan.observe(el));
  offs.push(() => ngoaiMan.disconnect());
}

/* ---------- đường dẫn: #learn, #courses… ----------
 * Bản gốc ĐỌC `location.hash` lúc mở trang nhưng không bao giờ GHI, nên mở một
 * màn không đổi URL và nút Back của trình duyệt rời luôn khỏi trang. Đây là
 * thứ người đi test kêu đầu tiên. Nay mỗi lần mở/đóng màn là một mục history,
 * và `hashchange` lái cảnh theo URL.
 * `pushState` KHÔNG bắn `hashchange`, nên không có vòng lặp: chỉ Back/Forward
 * của trình duyệt mới gọi `laiTheoHash`. */
const hashRoute = () => { const h = location.hash.replace(/^#/, ''); return ROUTES.includes(h) ? h : null; };
function ghiHash(r){
  const want = r ? '#' + r : '';
  if ((location.hash || '') === want) return;
  try { history.pushState(null, '', want || location.pathname + location.search); }
  catch (e) { location.hash = want; }
}
let hashThu = 0;
function laiTheoHash(){
  if (dead) return;
  /* Đang giữa một lượt chuyển màn thì go/sibling TỰ BỎ lượt gọi (cả hai mở đầu
     bằng `if (busy) return`), nên nếu không thử lại thì URL đổi mà cảnh đứng
     yên — bấm Back hai lần nhanh là thấy. Thử lại tối đa ~4 giây rồi thôi. */
  if (busy){ if (hashThu++ < 12) setTimeout(laiTheoHash, 350); return; }
  hashThu = 0;
  const h = hashRoute();
  if (h && h !== route){ if (route) sibling(h); else go(h); }
  else if (!h && route) back();
}
on(window,'hashchange', laiTheoHash);

const img = $('#roomImg');
/* `dead` phải kiểm ở đây: StrictMode mount → unmount → mount, và `load` của
   room.webp (2 752 px, có cache hay không là chuyện của trình duyệt) hoàn toàn
   có thể bắn SAU cleanup của lần mount đầu. Không kiểm thì lần mount chết vẫn
   chạy `layout()` + `runIntro()` trên DOM đã bị xoá. */
const start = () => {
  if (dead) return;
  layout();
  const h = hashRoute();
  if (h){ finishIntro(); countUp(); drawCal(); go(h); }
  /* Dựng LẠI vì số thật về sau mốc chờ (StudyRoom.tsx, lib/goc-hoc-cho-so.ts):
     người học đã xem màn mở đầu — có khi nó còn đang chạy dở — nên vào thẳng
     trạng thái cuối, không bật đèn lần hai. */
  else if (state.boQuaMoDau){ finishIntro(); countUp(); drawCal(); }
  else runIntro();
};
if (img.complete) start(); else on(img, 'load', start);
return function dispose(){
  dead = true;
  timers.forEach(id => window.clearTimeout(id)); timers.clear();
  rafs.forEach(id => window.cancelAnimationFrame(id)); rafs.clear();
  offs.forEach(off => off()); offs.length = 0;
  document.documentElement.style.removeProperty('--side');
};
}
