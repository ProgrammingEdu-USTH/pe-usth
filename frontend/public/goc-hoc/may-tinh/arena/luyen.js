// MÀN LUYỆN của Đấu trường, là màn mở đầu: sảnh → trận → kết quả. Không cần máy chủ và không cần đăng nhập.
//
// Việc của tệp này là vẽ và nối nút. Luật trận ở tran.js, chọn đề ở chon-de.js, chấm ở cham.js, sổ kết quả ở nhat-ky.js.
import { BAI, DE, CAU } from './de-theo-bai.js';
import * as T from './tran.js';
import { MUC, lichMay, lucXong } from './doi-thu.js';
import { daHoc, coBaiXong, baiMoiNhat, baiCua, duongBai, conThieu, xepDe, chonCau, chonLoi } from './chon-de.js';
import { chamBai, chayViDu, thuDauVao, dienLoi, timChoSua } from './cham.js';
import { hienPy, docPy, saiKhuon } from './soi.js';
import { docSo, ghi, ghiLuot, ketQuaCua, daLam } from './nhat-ky.js';
import { maHoa, giaiMa } from './thach.js';
import { baiDaHocTrenMayChu } from './api.js';
import { soi, suaMotCho, boSoi, warmUp, isLoaded, onLoadState } from './grader.js';
import { esc, ico, hlPy, ganSoan, COARSE, mangYeu } from './chung.js';

const LOAI = {
  bat: { ten: 'Bắt lỗi', noi: 'Mã này có một lỗi cài sẵn. Tìm chỗ nó tính sai rồi sửa.' },
  viet: { ten: 'Viết mã', noi: 'Viết vài dòng Python để giải một đề ngắn.' },
  doan: { ten: 'Đoán kết quả', noi: 'Đọc 5 đoạn mã ngắn, chọn thứ mỗi đoạn in ra.' },
};
const KHOA_CHON = 'pe-dau-truong-chon';

let root = null, ctx = {}, hen = null, go = null, unload = null;
let M = null, man = '';
let ban = null;    // trận đang chờ Python. Trận khác thì nút vẫn bấm được
let raHtml = '';   // khung kết quả của trận
let chon = { loai: 'bat', bai: null, doi: 'de' }; // người mới bắt đầu bằng đọc mã có sẵn, không phải trang giấy trắng
let hoc = null, soBai = null, thach = null;
let doDang = null; // trận bỏ dở lần trước, chờ người chơi quyết ở sảnh
let deMa = null;   // đề người chơi tự chọn; null là theo gợi ý
let hetDe = false; // vừa làm xong đề cuối cùng vừa sức: sảnh nói điều đó thay vì lặng lẽ đưa lại đề cũ

const $ = (s) => root?.querySelector(s);
const toast = (t) => (ctx.toast ? ctx.toast(t) : console.info(t));
/** `code` trong lời văn thành thẻ code. */
const loiVan = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
const dongHo = (ms) => { const s = Math.floor(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const lauBao = (ms) => { const s = Math.max(1, Math.round(ms / 1000)), p = Math.floor(s / 60); return [p && `${p} phút`, (s % 60 || !p) && `${s % 60} giây`].filter(Boolean).join(' '); };
const tenBai = (ma) => { const b = baiCua(ma); return `Bài ${b.so} · ${b.ten}`; };
const nutBai = (ma, chu = 'Xem lại', lop = 'ar-bai') => `<a class="${lop}" href="${duongBai(ma)}" target="_top">${chu} ${esc(tenBai(ma))}</a>`;
/** Đầu vào viết như trong Python: `so_ly = 2, gia = 15`, hoặc `solve([1, 2])`. */
const viVao = (de, v) => (de.kieu === 'ham' ? `solve(${de.vao.map((k, i) => hienPy(v[i], k)).join(', ')})` : de.vao.map((k, i) => `${k.ten} = ${hienPy(v[i], k)}`).join(', '));
const viRa = (k) => k.hien ?? hienPy(JSON.parse(k.json));

/* ================= vào / ra ================= */
export function mount(el, options = {}) {
  unmount();
  root = el; ctx = options;
  root.classList.add('arena');
  try { chon = { ...chon, ...JSON.parse(localStorage.getItem(KHOA_CHON)) }; } catch { /* lần đầu */ }
  if (!(chon.loai in LOAI)) chon.loai = 'bat';
  thach = giaiMa(location.hash); moMuc();
  M = T.lay(); ban = null;
  // Tải lại trang hoặc bấm Back từ bài học về thì đứng lại đúng màn cũ. Mở Đấu trường lần khác thì bắt đầu ở sảnh, và trận dở
  // (nếu có) là một lời mời làm tiếp.
  doDang = null;
  if (M && !['reload', 'back_forward'].includes(performance.getEntriesByType('navigation')[0]?.type)) { doDang = M.het ? null : M; M = null; }
  if (M && !M.het) chayTiep();
  raHtml = '';
  go = new AbortController();
  root.addEventListener('click', bam, go);
  root.addEventListener('change', (e) => { if (e.target.id === 'arBaiDaHoc') doiBai(e.target.value); }, go);
  root.addEventListener('submit', (e) => { e.preventDefault(); if (e.target.id === 'arThuVao') void thuVao(); }, go);
  addEventListener('keydown', phim, go);
  addEventListener('hashchange', () => {
    if (M && !M.het) return; // đang trong trận: đường dẫn mới không được cướp màn
    const t = giaiMa(location.hash);
    if (t) thach = t; else if (!moMuc()) return;
    M = null; ve();
  }, go);
  unload = onLoadState(veChip);
  if (!mangYeu()) void warmUp();
  tinhHoc();
  veLaiKetQua();
  try { ve(); } catch (e) { console.error(e); M = doDang = null; T.cat(null); ve(); } // trận cất dở mà hỏng thì bỏ trận, đừng để cả Đấu trường không mở được
  void hoiMayChu();
  hen = setInterval(() => { if (!root?.isConnected) unmount(); else nhip(); }, 500);
}
export function unmount() {
  clearInterval(hen); hen = null;
  go?.abort(); go = null;
  unload?.(); unload = null;
  if (M) { T.nghi(M); T.cat(M); }
  boSoi();
  root = null;
}
export function status() {
  if (!M || M.het) return { text: 'Đấu trường', live: false };
  return { text: M.doi ? `${LOAI[M.loai].ten} · ${dongHo(T.daQua(M))}` : LOAI[M.loai].ten, live: true };
}

/** Trang khác của PE dẫn thẳng tới một mục trong sổ kết quả, ví dụ `#muc=viet/PY14-di-tre`: sảnh mở ra với đúng đề đó. Mã lạ thì bỏ qua. */
function moMuc() {
  const [, loai, ma] = /^#muc=(viet|bat|doan)\/([\w-]+)$/.exec(location.hash) ?? [];
  const co = loai === 'doan' ? CAU.some((c) => c.ma === ma) : DE.some((d) => d.ma === ma && (loai !== 'bat' || d.loi.some((l) => l.code)));
  if (!co) return false;
  chon.loai = loai; deMa = loai === 'doan' ? null : ma;
  boHash();
  return true;
}
const boHash = () => history.replaceState(null, '', location.pathname + location.search);

/* ================= đã học tới đâu ================= */
function docChup() { try { return JSON.parse(localStorage.getItem('pe-ho-so-chup-v1')); } catch { return null; } }
function tinhHoc() {
  const chup = docChup();
  hoc = daHoc({ tuChon: chon.bai, chup, soBai });
  hoc.coDuLieu = hoc.nguon === 'du-lieu' || daHoc({ chup, soBai }).nguon === 'du-lieu';
}
/** Hồ sơ trên máy chưa có thì hỏi máy chủ, và chỉ khi đã có phiên: mở Đấu trường không được tự tạo tài khoản khách. */
async function hoiMayChu() {
  if (coBaiXong(docChup())) return;
  soBai = await baiDaHocTrenMayChu();
  if (!root || !soBai?.length) return;
  tinhHoc();
  if (man === 'sanh') ve();
}
const luuChon = () => { try { localStorage.setItem(KHOA_CHON, JSON.stringify(chon)); } catch { /* chế độ riêng tư */ } };
function doiBai(ma) { chon.bai = ma || null; deMa = null; hetDe = false; luuChon(); tinhHoc(); ve(); $('#arBaiDaHoc')?.focus(); }

/** Đồng hồ chạy lại, trừ khi đang đọc lời giải thích của câu vừa trả lời. */
function chayTiep() { if (!(M.loai === 'doan' && T.dangXem(M))) T.choiTiep(M); }

/* ================= vẽ ================= */
function ve() {
  if (!root) return;
  const moi = !M ? 'sanh' : M.het ? 'ket' : 'tran';
  const doiMan = moi !== man;
  if (doiMan && man) chanBam(); // chạm hai lần vào nút cũ thì cú thứ hai không được trúng thứ vừa hiện ra dưới ngón tay
  man = moi;
  root.innerHTML = moi === 'sanh' ? sanhHTML() : moi === 'ket' ? ketHTML() : M.loai === 'doan' ? doanHTML() : phongHTML();
  if (moi === 'tran' && M.loai !== 'doan') noiPhong();
  if (moi === 'sanh') { const ds = $('.ar-kho-ds'), d = ds.querySelector('[aria-pressed="true"]')?.closest('li'); if (d) ds.scrollTop = d.offsetTop - ds.offsetTop; }
  if (doiMan) { root.scrollTop = 0; ngam(root.querySelector('h1,h2')); }
  nhip();
}
/** Đưa tiêu điểm tới một chỗ vừa vẽ. Không làm vậy thì tiêu điểm rơi về đầu trang, người dùng bàn phím phải Tab lại từ đầu. */
function ngam(o) { if (o) { o.tabIndex = -1; o.focus({ preventScroll: true }); } }
const chuChip = () => (isLoaded() ? 'Python sẵn sàng' : mangYeu() ? 'Python tải khi vào trận (khoảng 13 MB)' : 'Đang nạp Python…');
const chipHTML = () => `<span class="ar-py ${isLoaded() ? 'ok' : mangYeu() ? 'yeu' : ''}" id="arPy">${chuChip()}</span>`;
function veChip() { const c = $('#arPy'); if (c) { c.className = `ar-py ${isLoaded() ? 'ok' : mangYeu() ? 'yeu' : ''}`; c.textContent = chuChip(); } }

/* ---------- sảnh ---------- */
const kyLuc = (d) => docSo().luot[d];
function deDangChon() {
  const so = docSo().muc, ds = xepDe(chon.loai, { ...hoc, so });
  return (deMa && (ds.find((x) => x.de.ma === deMa) ?? { de: DE.find((d) => d.ma === deMa), lyDo: 'Bạn tự chọn đề này.', vi: '' })) || ds[0];
}
function sanhHTML() {
  const doan = chon.loai === 'doan', de = doan ? null : deDangChon(), cauLam = doan && chonCau({ ...hoc, so: docSo().muc });
  const luot = de && kyLuc(tenDua(de.de));
  const doi = chon.doi === 'ky-luc' && !luot ? 'de' : chon.doi;
  const loiMoi = doDang || thach; // đã có một lời mời ở trên thì "Vào trận" lùi lại làm nút phụ, để màn chỉ có một nút chính
  const nutDoi = (id, ten) => `<button type="button" class="ar-level" data-lam="doi" data-id="${id}" aria-pressed="${doi === id}">${ten}</button>`;
  return `<div class="pghead ar-dau"><div><h1>Đấu trường</h1><p>Đề chỉ dùng những bài bạn đã học. Mã sai thì máy đưa ra đúng đầu vào làm nó sai.</p></div>
    <button type="button" class="btn ghost" data-lam="online">Đấu với người thật</button></div>
  ${doDang ? `<section class="ar-loithach"><div><b>Bạn đang làm dở ${doDang.loai === 'doan' ? '5 câu Đoán kết quả' : `đề ${esc(T.deCua(doDang).ten)}`}</b><span>Bài làm vẫn còn, đồng hồ dừng từ lúc bạn rời đi.</span></div>
    <div class="ar-cta"><button type="button" class="btn ar-go" data-lam="lam-tiep">Làm tiếp</button><button type="button" class="btn ghost" data-lam="bo-do">Bỏ</button></div></section>` : ''}
  ${thach ? thachHTML() : ''}
  ${hetDe ? `<section class="ar-loithach"><div><b>Bạn đã làm hết đề ${LOAI[chon.loai].ten} tới bài này</b><span>${baiMoiNhat(hoc.ma) === BAI.at(-1).ma ? 'Làm lại đề cũ để xem còn nhớ không, hoặc đổi kiểu trận.' : 'Chọn bài xa hơn ở ô "Bạn đã học tới" để có đề mới, hoặc đổi kiểu trận.'}</span></div></section>` : ''}
  <div class="ar-lobby">
    <section class="ar-hero ar-sanh">
      <div class="ar-rays" aria-hidden="true"></div>
      <label class="ar-hoc" for="arBaiDaHoc"><span>Bạn đã học tới</span>
        <select id="arBaiDaHoc">${BAI.map((b) => `<option value="${b.ma}" ${b.ma === baiMoiNhat(hoc.ma) ? 'selected' : ''}>Bài ${b.so} · ${esc(b.ten)}</option>`).join('')}</select></label>
      <p class="ar-nguon">${hoc.nguon === 'du-lieu' ? 'Lấy từ những bài bạn đã làm trên PE. Chưa đúng thì chọn lại.'
        : hoc.nguon === 'tu-chon' && hoc.coDuLieu ? 'Bạn tự chọn. <button type="button" class="ar-link" data-lam="theo-du-lieu">Dùng bài đã học trên PE</button>'
          : 'Chọn bài gần nhất bạn đã học, đề sẽ đổi theo.'}</p>
      <div class="ar-loai" role="group" aria-label="Kiểu trận">${Object.entries(LOAI).map(([id, l]) => `<button type="button" data-lam="loai" data-id="${id}" aria-pressed="${chon.loai === id}"><b>${l.ten}</b><span>${l.noi}</span></button>`).join('')}</div>
      <p class="ar-loai-noi">${LOAI[chon.loai].noi}</p>
      <div class="ar-de-chon">${doan
        ? `<div data-vi="${esc(cauLam.vi)}"><b>5 câu từ các bài bạn đã học</b><small class="ar-lydo">${esc(cauLam.lyDo)}</small><small>Không cần tải Python.</small></div>`
        : `<div data-vi="${esc(de.vi)}"><b>${esc(de.de.ten)}</b><small>${esc(tenBai(de.de.bai))}</small><small class="ar-lydo">${esc(de.lyDo)}</small></div><button type="button" class="btn ghost" data-lam="de-khac">Đổi đề</button>`}</div>
      <div class="ar-levels" role="group" aria-label="Đua với"><span class="ar-levels-k">Đua với</span>
        ${MUC.map((m) => nutDoi(m.id, m.ten)).join('')}${luot ? nutDoi('ky-luc', 'Kỷ lục của tôi') : ''}${nutDoi('khong', 'Không đua')}</div>
      <p class="ar-nguon">Muốn đua với bạn bè: làm xong một đề rồi gửi đường dẫn thách.</p>
      <div class="ar-cta${loiMoi ? ' phu' : ''}">${doan ? '' : `<span class="ar-cta-de">${esc(de.de.ten)}</span>`}<button type="button" class="btn ${loiMoi ? 'ghost' : 'ar-go'}" id="arVao" data-lam="vao">${ico('play')}Vào trận</button>${doan ? '' : chipHTML()}</div>
      <p class="ar-nguon">Không giới hạn giờ, sai thì làm lại. Máy là lịch chạy mô phỏng, không phải AI. Trận luyện không tính Elo.</p>
    </section>
    <section class="ar-panel glass">${doan ? khoCauHTML() : khoDeHTML(de.de.ma)}</section>
  </div>`;
}
const tenDua = (d) => `${chon.loai}/${d.ma}${chon.loai === 'bat' ? `#${chonLoi(d, docSo().muc)}` : ''}`;
const nhanMuc = { 'tu-lam': 'Tự làm được', 'sai-lan-dau': 'Làm được sau khi sửa', 'can-goi-y': 'Cần gợi ý', 'chua-duoc': 'Chưa xong' };
function khoDeHTML(dangChon) {
  const so = docSo().muc, ds = DE.filter((d) => chon.loai !== 'bat' || d.loi.some((l) => l.code));
  const xong = ds.filter((d) => daLam(so[`${chon.loai}/${d.ma}`])).length;
  return `<h2 class="ar-kho">Đề theo từng bài học <small>đã xong ${xong}/${ds.length}</small></h2>
  <ul class="ar-list ar-kho-ds">${BAI.filter((b) => ds.some((d) => d.bai === b.ma)).map((b) => `<li><b>Bài ${b.so} · ${esc(b.ten)}</b>${ds.filter((d) => d.bai === b.ma).map((d) => {
    const thieu = conThieu(d, hoc.ma), k = so[`${chon.loai}/${d.ma}`]?.k;
    return `<button type="button" data-lam="chon-de" data-id="${d.ma}" aria-pressed="${d.ma === dangChon}" ${thieu.length ? 'disabled' : ''}><span>${esc(d.ten)}</span><small class="${k ?? ''}">${thieu.length ? `Cần học bài ${baiCua(thieu.at(-1)).so}` : nhanMuc[k] ?? ''}</small></button>`;
  }).join('')}</li>`).join('')}</ul>`;
}
function khoCauHTML() {
  const so = docSo().muc;
  return `<h2 class="ar-kho">Câu hỏi theo từng bài học</h2>
  <ul class="ar-list ar-kho-ds">${BAI.filter((b) => CAU.some((c) => c.bai === b.ma)).map((b) => {
    const ds = CAU.filter((c) => c.bai === b.ma), dung = ds.filter((c) => daLam(so[`doan/${c.ma}`])).length;
    return `<li><b>Bài ${b.so} · ${esc(b.ten)}</b><small>${hoc.ma.has(b.ma) ? `Đã đúng ${dung}/${ds.length} câu` : 'Chưa học tới'}</small></li>`;
  }).join('')}</ul>`;
}
function thachHTML() {
  const de = thach.de && DE.find((d) => d.ma === thach.de), ten = esc(thach.ten || 'Một người bạn'), chuaBiet = hoc.nguon === 'chua-biet';
  const thieu = de ? conThieu(de, hoc.ma) : [...new Set(thach.cau.map((m) => CAU.find((c) => c.ma === m).bai))].filter((b) => !hoc.ma.has(b));
  const [het, n] = thach.lich.at(-1);
  return `<section class="ar-loithach"><div><b>${ten} thách bạn: ${de ? `${LOAI[thach.loai].ten}, đề ${esc(de.ten)}` : 'Đoán kết quả, 5 câu'}</b>
    <span>${de ? `Người gửi làm xong trong ${lauBao(het)}.` : `Người gửi đúng ${n}/5 câu trong ${lauBao(het)}.`} Số này do người gửi tự gửi, PE không kiểm được.${!thieu.length ? '' : chuaBiet ? ` ${de ? 'Đề' : 'Có câu'} dùng kiến thức tới bài ${baiCua(thieu.at(-1)).so}.` : ` Đề có phần ở bài ${baiCua(thieu.at(-1)).so}, bạn chưa học tới.`}</span></div>
    <div class="ar-cta"><button type="button" class="btn ${doDang ? 'ghost' : 'ar-go'}" data-lam="nhan-thach">${thieu.length && !chuaBiet ? 'Vẫn thử' : 'Nhận lời'}</button><button type="button" class="btn ghost" data-lam="bo-thach">Bỏ qua</button></div></section>`;
}

/* ---------- thanh trận ---------- */
/** Chữ dưới thanh tiến độ. Viết mã không đếm "đúng n/12 đầu vào" của ai: của máy thì là số bịa, của người chơi thì họ không biết 12 là gì. */
const chuTien = (n, tong, toi) => (M.loai === 'doan' ? `đúng ${n}/${tong} câu` : toi ? (M.loai === 'bat' ? `bước ${Math.min(n + 1, tong)}/${tong}` : '') : n >= tong ? 'đã xong' : 'đang làm');
function thanhHTML() {
  const tong = T.tongCua(M);
  const ben = (id, ten, n, toi) => `<b>${esc(ten)}</b><div class="prog"><i id="${id}B" style="width:${(n / tong) * 100}%"></i></div><small id="${id}N">${chuTien(n, tong, toi)}</small>`;
  return `<div class="ar-score"><div class="ar-side ar-me"><div>${ben('arToi', 'Bạn', T.daXong(M), true)}</div></div>
    <div class="ar-mid">${M.doi ? '<span class="ar-big" id="arGio" role="timer">00:00</span>' : ''}<button type="button" class="ar-link" data-lam="dung">${M.loai === 'doan' ? 'Dừng trận' : 'Dừng và xem lời giải'}</button></div>
    ${M.doi ? `<div class="ar-side op"><div>${ben('arHo', M.doi.kieu === 'may' ? `${M.doi.ten} (mô phỏng)` : M.doi.ten, 0)}</div></div>` : '<div class="ar-side op"><div><small>Không đua, cứ thong thả</small></div></div>'}</div>`;
}
function nhip() {
  if (man !== 'tran' || !M?.doi) return;
  const luc = Date.now(), n = T.doiDaXong(M, luc), tong = T.tongCua(M), o = $('#arHoN');
  $('#arGio').textContent = dongHo(T.daQua(M, luc));
  if (o.textContent !== chuTien(n, tong)) o.textContent = chuTien(n, tong);
  $('#arHoB').style.width = `${(n / tong) * 100}%`;
  // Báo một lần, ở lớp nổi: chèn một dòng vào trang thì nút "Nộp bài" tụt xuống đúng lúc người chơi đang bấm.
  if (!M.daBao && T.doiXongTruoc(M, luc)) { M.daBao = true; T.cat(M); toast(`${M.doi.ten} xong rồi. Bạn cứ làm tiếp, không ai giục.`); }
}

/* ---------- phòng Viết mã và Bắt lỗi ---------- */
const deHTML = (chu) => chu.split('\n').map((d) => `<p>${loiVan(d)}</p>`).join('');
function phongHTML() {
  const de = T.deCua(M), bat = M.loai === 'bat', viDu = bat ? T.loiCua(M).viDu : de.thu.slice(0, de.soViDu);
  return `${thanhHTML()}
  <div class="lesson ar-room">
    <div class="lx ar-prob">
      <div class="eyebrow">${esc(tenBai(de.bai))}</div>
      <h2>${esc(de.ten)}</h2>
      ${bat && M.buoc === 1 ? '<p class="ar-viec">Đọc đề, rồi xem đoạn mã ở dưới. Trong đó có một lỗi cài sẵn cho bạn tìm.</p>' : ''}
      <div class="ar-stmt">${deHTML(de.de)}</div>
      <table class="ar-ex"><thead><tr><th>${de.kieu === 'ham' ? 'Hàm nhận' : 'Đề cho sẵn'}</th><th>Là gì</th></tr></thead><tbody>
        ${de.vao.map((k) => `<tr><td><code>${esc(k.ten)}</code></td><td>${esc(k.nghia)}</td></tr>`).join('')}</tbody></table>
      <p class="ar-can">${de.kieu === 'ham' ? 'Viết tiếp hàm <code>solve</code> và trả kết quả bằng <code>return</code>.' : `Gán kết quả vào <code>${esc(de.ra)}</code>.`}</p>
      <table class="ar-ex"><thead><tr><th>Ví dụ</th><th>Kết quả đúng</th></tr></thead><tbody>
        ${viDu.map(([v, r, hien]) => `<tr><td><code>${esc(viVao(de, v))}</code></td><td><code>${esc(hien ?? hienPy(r))}</code></td></tr>`).join('')}</tbody></table>
    </div>
    <div class="edx">${bat && M.buoc === 1 ? timHTML(de) : soanHTML()}</div>
  </div>`;
}
function soanHTML() {
  return `<div class="bar"><b>${M.loai === 'bat' ? 'Bước 2/2 · Sửa mã' : 'Mã của bạn'}</b>
      <button type="button" class="btn ar-run" data-lam="chay-thu">${ico('play')}Chạy thử</button>
      <button type="button" class="btn run" id="arNop" data-lam="nop">${ico('check')}Nộp bài</button></div>
    <div class="ar-ed"><pre class="gut" id="arGut" aria-hidden="true"></pre><textarea id="arCode" spellcheck="false" autocapitalize="off" autocorrect="off" autocomplete="off" aria-label="Mã Python của bạn">${esc(M.code)}</textarea></div>
    <div class="out ar-out" id="arOut" aria-live="polite">${raHtml || `<p class="ar-hint">Chạy thử để xem mã cho ra gì ở ${M.loai === 'bat' ? 'vài đầu vào' : 'các ví dụ'}. Nộp bài khi thấy đúng: máy tự sinh thêm nhiều đầu vào khác để thử.${COARSE.matches ? '' : ' Bàn phím: Ctrl+Enter chạy thử, Ctrl+Shift+Enter nộp, Esc rồi Tab để ra khỏi ô mã.'}</p>`}</div>`;
}
/** Khối mã có số dòng; `nghi` là các dòng cần nhìn kỹ. `--thut` để dòng dài bị xuống hàng vẫn đứng sâu hơn thụt lề của chính nó. */
const maSoDong = (code, nghi = []) => `<pre class="qz-code ar-ma">${code.replace(/\s+$/, '').split('\n').map((d, i) => `<span class="ar-dongma${nghi.includes(i + 1) ? ' nghi' : ''}" style="--thut:${d.search(/\S|$/)}"><i aria-hidden="true">${i + 1}</i>${hlPy(d) || ' '}</span>`).join('')}</pre>`;
/** Bước 1 của Bắt lỗi: tìm một đầu vào làm mã tính sai. */
function timHTML(de) {
  const l = T.loiCua(M);
  return `<div class="bar"><b>Bước 1/2 · Tìm chỗ sai</b></div>
    <div class="ar-tim"><p>Mã này đúng với các ví dụ, nhưng nhóm PE đã cài vào một lỗi. Nhập một đầu vào làm nó tính sai.</p>
      ${maSoDong(l.code, M.goiY ? [l.dong] : [])}
      <form id="arThuVao" class="ar-thuvao" autocomplete="off">${de.vao.map((k, i) => oNhap(k, (M.oVao ?? l.viDu[0][0])[i], i)).join('')}
        <button class="btn ar-go" type="submit" id="arThu">Thử đầu vào này</button></form></div>
    <div class="out ar-out" id="arOut" aria-live="polite">${raHtml || '<p class="ar-hint">Đọc mã trước. Có số nào, chữ nào mà nó xử lý khác điều đề bài nói?</p>'}</div>`;
}
const chuO = (k, v) => (k.kieu === 'chu' || k.kieu === 'so-chu' ? v : hienPy(v, k));
const goiYO = (k) => (k.tu != null ? `từ ${k.tu} tới ${k.den}` : k.dai ? `${k.dai[0]} tới ${k.dai[1]} phần tử` : k.nghia);
function oNhap(k, v, i) {
  const o = k.kieu === 'chon' ? `<select name="v${i}">${k.tap.map((x, j) => `<option value="${j}" ${x === v ? 'selected' : ''}>${esc(hienPy(x))}</option>`).join('')}</select>`
    : `<input name="v${i}" value="${esc(chuO(k, v))}" spellcheck="false" autocapitalize="off" autocorrect="off" ${k.kieu === 'nguyen' && k.tu >= 0 ? 'inputmode="numeric"' : ''}>`;
  return `<label><span><code>${esc(k.ten)}</code> <small>${esc(goiYO(k))}</small></span>${o}</label>`;
}
function noiPhong() {
  const ta = $('#arCode');
  if (ta) ganSoan(ta, $('#arGut'), { doi: (v) => { M.code = v; T.cat(M); }, chayThu: () => void chayThu(), nop: () => void nop() });
}
/** Điện thoại: khung kết quả nằm dưới ô soạn mã, ngoài màn. Gập bàn phím rồi cuộn tới nó. */
function veRa(html) {
  raHtml = html;
  const o = $('#arOut'); if (!o) return;
  o.innerHTML = html;
  if (COARSE.matches) document.activeElement?.blur?.();
  o.scrollIntoView({ block: 'nearest' });
}
const loiHTML = (k, de) => { const { goc, cau } = dienLoi(k, de); return `${goc ? `<code class="ar-loi">${esc(goc)}</code>` : ''}${cau ? `<span>${loiVan(cau)}</span>` : ''}`; };
const giaTri = (k, de) => (k.json === undefined ? loiHTML(k, de) : `<code>${esc(viRa(k))}</code>`);
/** Thẻ ba dòng: đầu vào, mã cho ra gì, đúng phải là gì. */
const caHTML = (de, ca, cua = 'Mã của bạn cho') => `<dl class="ar-ca"><dt>Với đầu vào</dt><dd><code>${esc(viVao(de, ca.vao))}</code></dd><dt>${cua}</dt><dd class="sai">${giaTri(ca.cua, de)}</dd><dt>Đúng phải là</dt><dd class="dung">${giaTri(ca.can, de)}</dd></dl>`;

/** Chạy một việc cần Python: khoá nút, nói đang chờ gì, và chỉ vẽ nếu vẫn đang ở trận đó. */
async function voiPython(viec) {
  if (!M || M.het || ban === M) return;
  const cua = M, nut = root.querySelectorAll('.edx .btn'), dang = document.activeElement;
  ban = M; nut.forEach((b) => { b.disabled = true; });
  T.nghi(M); // chờ máy tải Python hay chạy mã thì không tính vào giờ của người chơi
  veRa(`<p class="ar-hint"><span class="ar-spin"></span> ${isLoaded() ? 'Đang chạy…' : 'Đang nạp Python, lần đầu mất một lúc. Thời gian này không tính vào trận.'}</p>`);
  try { await viec(); } catch (e) {
    if (M === cua && !M.het && root) veRa(`<p class="ar-err">${esc(e.message)}${e.code === 'LAU' ? ' Xem lại điều kiện của vòng lặp, và tránh <code>except:</code> không ghi tên lỗi.' : ''}</p>`);
  } finally {
    if (ban === cua) ban = null;
    nut.forEach((b) => { b.disabled = false; });
    if (M === cua && !M.het && root) T.choiTiep(M);
    // Nút bị khoá thì mất tiêu điểm: trả lại cho người dùng bàn phím. Trên điện thoại thì không, kẻo bàn phím ảo bật lên.
    if (!COARSE.matches && document.activeElement === document.body && dang?.isConnected) dang.focus({ preventScroll: true });
  }
}
const saiHTML = (de, s) => `<b class="ar-tieude">Chưa đúng. Đây là trường hợp nhỏ nhất máy tìm được:</b>${caHTML(de, s.ca)}
      <button type="button" class="btn ghost" data-lam="vi-sao">Vì sao?</button>
      <small>Đã thử ${s.daThu} đầu vào khác nhau. Sửa rồi nộp lại bao nhiêu lần cũng được.</small>`;
const batDuocHTML = (de, r) => `<b class="ar-tieude ok">Bắt được rồi! Mã này tính sai:</b>${caHTML(de, r, 'Mã có lỗi cho')}<small>Giờ sửa mã ở trên để nó đúng với mọi đầu vào, rồi nộp.</small>`;
/** Tải lại trang, hay mở bài học rồi bấm Back: dựng lại thứ người chơi đang đọc dở. */
function veLaiKetQua() {
  if (!M || M.het || M.loai === 'doan') return;
  const de = T.deCua(M);
  raHtml = M.saiCuoi ? saiHTML(de, M.saiCuoi) : M.timRa ? batDuocHTML(de, M.timRa) : '';
}
function chayThu() {
  return voiPython(async () => {
    const de = T.deCua(M), cua = M, r = await chayViDu(de, M.code, soi);
    if (M !== cua || M.het || !root) return; // đã dừng hoặc sang trận khác trong lúc chờ: kết quả này không còn là của ai
    const hong = r.kq?.filter((x) => x.cua.json === undefined) ?? [];
    const mot = r.khongChay ?? (hong.length === r.kq.length && hong.every((x) => x.cua.message === hong[0].cua.message && x.cua.loi === hong[0].cua.loi) ? hong[0].cua : null);
    veRa(mot ? `<div class="ar-khongchay"><b>${r.khongChay ? 'Mã chưa chạy được' : 'Mã chưa cho ra kết quả'}</b>${loiHTML(mot, de)}</div>`
      : `<small>Chạy thử · đúng ${r.kq.filter((x) => x.dat).length}/${r.kq.length} ví dụ</small><ul class="ar-runs">${r.kq.map((x) => `<li class="${x.dat ? 'ok' : 'no'}"><span class="k">${x.dat ? ico('check') : '✗'}</span>
        <span><code>${esc(viVao(de, x.vao))}</code><small>${x.cua.json === undefined ? loiHTML(x.cua, de) : `Mã của bạn cho ${giaTri(x.cua, de)}`}${x.dat ? '' : `. Đúng phải là <code>${esc(viRa(x.can))}</code>`}</small></span></li>`).join('')}</ul>${/\bprint\s*\(/.test(M.code) ? `<p class="ar-hint">Chữ in bằng <code>print</code> không hiện ở đây. Máy chỉ xem ${de.kieu === 'ham' ? 'giá trị hàm trả về' : `biến <code>${esc(de.ra)}</code>`}.</p>` : ''}`);
  });
}
function nop() {
  const luc = Date.now(), code = M.code;
  return voiPython(async () => {
    const de = T.deCua(M), cua = M, r = await chamBai(de, code, soi);
    // Sai thì tìm luôn chỗ cần sửa, thường dưới 0,1 giây. Không tìm được vì bất kỳ lý do gì thì vẫn phải nói mã sai với đầu vào nào.
    const cho = r.loai === 'sai' ? await timChoSua(de, code, soi, suaMotCho).catch(() => null) : null;
    if (M !== cua || M.het || !root) return; // đã dừng hoặc sang trận khác trong lúc chờ: kết quả này không còn là của ai
    if (r.loai === 'khong-chay') { veRa(`<div class="ar-khongchay"><b>Mã chưa chạy được, nên chưa tính là một lần nộp</b>${loiHTML(r.loi, de)}</div>`); return; }
    if (M.loai === 'viet') T.toiMoc(M, r.dung, luc); else if (r.loai === 'dat') T.toiMoc(M, 2, luc);
    if (r.loai === 'dat') { xongTran(false, r.daThu); return; }
    M.soLanSai++; M.saiCuoi = { ca: r.ca, vi: r.vi, daThu: r.daThu, code, cho };
    T.cat(M);
    if (M.loai === 'viet') $('#arToiB').style.width = `${(T.daXong(M) / r.tong) * 100}%`;
    veRa(saiHTML(de, M.saiCuoi));
  });
}
/** Vì sao sai: kiểu sai đã biết, không thì chỗ mà máy sửa thử rồi chạy lại thấy đúng. Không có cả hai thì nói là chưa chắc. */
const viSaoHTML = ({ vi, cho }) => (vi ? `<b>Mã của bạn sai theo kiểu này:</b> ${loiVan(vi.giang)}${cho?.dong.length ? ` Chỗ cần sửa ở <b>dòng ${cho.dong.join(' hoặc ')}</b>.` : ''}`
  : cho?.dong.length ? `Chỉ cần sửa một chỗ ở <b>dòng ${cho.dong.join(' hoặc ')}</b>. Máy đã sửa thử chỗ đó rồi chạy lại, và mã đúng ở cả ${cho.daThu} đầu vào. ${loiVan(cho.nhin)}`
    : `Chưa chắc sai ở đâu.${cho ? ` Máy đã sửa thử ${cho.soCach} cách, mỗi cách một chỗ, mà chưa cách nào đúng hết. Có thể mã còn hơn một chỗ sai.` : ''} Lần từng dòng với đầu vào ở trên.`);
function viSao(b) {
  const p = document.createElement('p'), s = M.saiCuoi;
  M.goiY = true; T.cat(M);
  p.innerHTML = `${viSaoHTML(s)} ${nutBai(s.vi?.on ?? T.deCua(M).bai, 'Xem lại', 'ar-trong')}`;
  b.replaceWith(p); raHtml = $('#arOut').innerHTML;
  if (!COARSE.matches) ngam(p);
  p.scrollIntoView({ block: 'nearest' });
}
async function thuVao() {
  const de = T.deCua(M), l = T.loiCua(M), f = $('#arThuVao');
  let v;
  try {
    v = de.vao.map((k, i) => {
      const c = f.elements[`v${i}`].value;
      if (k.kieu === 'chon') return k.tap[Number(c)];
      if (k.kieu === 'chu' || k.kieu === 'so-chu') return /^(["'“‘]).*(["'”’])$/.test(c.trim()) ? docPy(c.trim()) : c;
      return docPy(c);
    });
    const sai = de.vao.map((k, i) => saiKhuon(k, v[i])).find(Boolean);
    if (sai) throw new Error(sai);
  } catch (e) { veRa(`<p class="ar-err">${loiVan(e.message)}</p>`); return; }
  const luc = Date.now();
  M.oVao = v;
  await voiPython(async () => {
    const cua = M, r = await thuDauVao(de, l.code, v, soi);
    if (M !== cua || M.het || !root) return; // đã dừng hoặc sang trận khác trong lúc chờ: kết quả này không còn là của ai
    M.thu.push(v);
    if (r.lo) {
      T.toiMoc(M, 1, luc);
      M.buoc = 2; M.code = l.code; M.timRa = r;
      raHtml = batDuocHTML(de, r);
      T.cat(M);
      ve();
      veRa(raHtml);
      if (!COARSE.matches) $('#arCode').focus({ preventScroll: true });
      return;
    }
    T.cat(M);
    veRa(`<p><b>Chỗ này mã vẫn đúng:</b> <code>${esc(viVao(de, v))}</code> cho ${giaTri(r.cua, de)}.${r.cua.hien !== r.can.hien ? ` <code>${esc(viRa(r.cua))}</code> và <code>${esc(viRa(r.can))}</code> bằng nhau nên vẫn tính là đúng. Tìm đầu vào làm hai số khác hẳn nhau.` : ''}</p><p class="ar-hint">Thử một đầu vào khác hẳn: số rất nhỏ, đúng ngay mốc mà đề nhắc tới, hoặc hai giá trị bằng nhau.</p>
      ${M.thu.length >= 3 ? '<button type="button" class="btn ghost" data-lam="goi-y">Cho tôi gợi ý</button>' : ''}`);
  });
}

/* ---------- Đoán kết quả ---------- */
/** Thứ tự bốn đáp án: xáo theo mã câu và lúc vào trận, nên vẽ lại hay tải lại trang không làm đáp án nhảy chỗ. */
function dapAn(c) {
  const bam = (s) => [...s].reduce((h, x) => Math.imul(h ^ x.charCodeAt(0), 16777619), 2166136261 ^ M.batDau) >>> 0;
  return [c.dung, ...c.nham.map((n) => n.ra)].sort((a, b) => bam(c.ma + a) - bam(c.ma + b));
}
function doanHTML() {
  const c = T.cauCua(M), xem = T.dangXem(M), daChon = xem ? M.chon[M.i] : null, dung = daChon === c.dung;
  return `${thanhHTML()}
  <div class="qz-hai"><div class="qz-card"><h2>Câu ${M.i + 1}/${M.cau.length} · Đoạn mã này in ra gì?</h2><pre class="qz-code">${hlPy(c.code)}</pre></div>
    <div class="qz-opts">${dapAn(c).map((o, i) => `<button type="button" class="qz-opt ${xem ? (o === c.dung ? 'right' : o === daChon ? 'wrong' : '') : ''}" data-lam="tra-loi" data-id="${i}" ${xem ? 'disabled' : ''}><pre>${esc(o)}</pre>${!xem ? '' : o === c.dung ? '<em class="dung">Đáp án đúng</em>' : o === daChon ? '<em class="sai">Bạn chọn</em>' : ''}</button>`).join('')}</div></div>
  <div class="qz-stat" id="arGiai" aria-live="polite">${xem ? `<p><b class="${dung ? 'ok' : 'bad'}">${dung ? 'Đúng!' : 'Chưa đúng.'}</b> ${dung ? '' : `Đoạn mã in ra <code>${esc(c.dung)}</code>. ${loiVan(c.nham.find((n) => n.ra === daChon).vi)}`}</p>
    <div class="ar-cta"><button type="button" class="btn ar-go" id="arCauTiep" data-lam="cau-tiep">${M.i + 1 < M.cau.length ? 'Câu tiếp theo' : 'Xem kết quả'}</button><small>Đồng hồ đang dừng.</small></div>` : ''}</div>`;
}

/* ---------- kết quả ---------- */
function ketHTML() {
  const kc = T.ketCuc(M), doan = M.loai === 'doan', de = doan ? null : T.deCua(M), tong = T.tongCua(M);
  const n = T.daXong(M), ho = M.doi?.lich.at(-1), chenh = M.doi && Math.abs(lucXong(M.doi.lich) - M.het.luc), boCuoc = kc === 'bo';
  const tieuDe = doan ? (boCuoc ? 'Chưa xong 5 câu' : `Đúng ${n}/${tong} câu`) : boCuoc ? 'Chưa xong đề này' : kc === 'thang' ? 'Bạn thắng!' : kc === 'hoa' ? 'Hoà!' : 'Làm được rồi!';
  // Câu đầu là bằng chứng: máy đã thử gì. Thời gian đứng sau, vì nhanh không có nghĩa là hiểu.
  const chinh = boCuoc ? (doan ? `Bạn dừng ở câu ${M.chon.length + (T.dangXem(M) ? 0 : 1)}.` : `Không sao. ${M.saiCuoi || (M.loai === 'bat' && M.buoc === 1) ? 'Xem chỗ vướng ở dưới' : 'Xem lời giải mẫu hoặc ôn lại bài'} rồi thử lại lúc nào cũng được.`)
    : doan ? (M.doi ? `${M.doi.ten} đúng ${ho[1]} câu. ${{ thang: 'Bạn thắng!', hoa: 'Hoà.', sau: 'Làm lại là hơn được thôi.' }[kc]}` : '')
      : `Máy đã thử mã ${M.loai === 'bat' ? 'bạn sửa' : 'của bạn'} ở ${M.het.daThu} đầu vào khác nhau và không tìm thấy chỗ nào sai.`;
  const phu = boCuoc ? '' : `Bạn làm trong ${lauBao(M.het.luc)}${doan || !M.doi || kc === 'hoa' ? '' : kc === 'thang' ? `, nhanh hơn ${M.doi.ten} ${lauBao(chenh)}` : `, sau ${M.doi.ten} ${lauBao(chenh)}`}.`;
  return `<div class="ar-result ${{ thang: 'win', bo: 'loss', hoa: 'draw' }[kc] ?? 'win'}">
    <div class="ar-rays" aria-hidden="true"></div>
    <div class="eyebrow">${LOAI[M.loai].ten}${de ? ` · ${esc(de.ten)}` : ''}</div>
    <h2>${esc(tieuDe)}</h2>${chinh ? `<p class="ar-bangchung">${esc(chinh)}</p>` : ''}${phu ? `<p class="ar-thoigian">${esc(phu)}</p>` : ''}
    ${doan ? onDoanHTML() : onDeHTML(de)}
    <div class="ar-cta">${boCuoc && !doan ? `<button type="button" class="btn ar-go" data-lam="lam-lai">Thử lại, không tính giờ</button><button type="button" class="btn ghost" data-lam="tiep">Đề khác</button>`
      : `<button type="button" class="btn ar-go" data-lam="tiep">${doan ? '5 câu khác' : 'Đề tiếp theo'}</button><button type="button" class="btn ghost" data-lam="lam-lai">${doan ? 'Làm lại 5 câu này' : M.doi ? 'Đua lại với chính mình' : 'Làm lại đề này'}</button>`}${M.het.boCuoc ? '' : '<button type="button" class="btn ghost" data-lam="mo-thach" aria-expanded="false" aria-controls="arThach">Thách bạn bè</button>'}<button type="button" class="btn ghost" data-lam="ve-sanh">Về sảnh</button></div>
    ${M.het.boCuoc ? '' : `<div class="ar-on" id="arThach" hidden>
      <p>Bạn bè mở đường dẫn là vào đúng ${doan ? '5 câu này' : 'đề này'}, đua với thời gian của bạn. Đường dẫn có thời gian bạn làm, không có mã bạn viết.</p>
      <label class="ar-ten"><span>Tên hiện cho bạn bè</span><input id="arTen" maxlength="20" placeholder="Ví dụ: An lớp B1" autocomplete="off"></label>
      <div><button type="button" class="btn ghost" data-lam="gui-thach">${navigator.share && COARSE.matches ? 'Gửi đường dẫn' : 'Chép đường dẫn'}</button></div></div>`}
  </div>`;
}
function onDeHTML(de) {
  const s = M.saiCuoi, l = M.loai === 'bat' ? T.loiCua(M) : null, vi = l ?? s?.vi;
  const phan = [];
  if (l && M.het.boCuoc && M.buoc === 1) phan.push(`<b>Đầu vào này làm mã sai</b>${caHTML(de, l.ca, 'Mã có lỗi cho')}`);
  else if (s) phan.push(`<b>${M.het.boCuoc ? 'Chỗ mã của bạn còn sai' : 'Lần nộp trước bạn vướng ở đây'}</b>${caHTML(de, s.ca)}`);
  if (vi && (l || s)) phan.push(`<b>${l ? `Lỗi cài sẵn ở dòng ${l.dong}` : 'Mã đó sai theo kiểu này'}</b><p>${loiVan(vi.giang)}</p>`);
  else if (s && (M.het.boCuoc || M.goiY)) phan.push(`<p>${viSaoHTML(s)}</p>${s.cho?.dong.length ? maSoDong(s.code, s.cho.dong) : ''}`);
  phan.push(nutBai(vi?.on ?? de.bai));
  return `<div class="ar-on">${phan.join('')}</div>
    <details class="ar-gap"><summary>${M.het.boCuoc ? 'Xem lời giải mẫu' : 'So với lời giải mẫu'}</summary><pre class="qz-code">${hlPy(de.giai)}</pre></details>`;
}
function onDoanHTML() {
  const lam = M.chon.map((x, i) => ({ c: T.cauCua(M, i), x }));
  const bai = [...new Set(lam.filter(({ c, x }) => x !== c.dung).map(({ c }) => c.bai))];
  return `<ol class="ar-on ar-cau">${lam.map(({ c, x }) => `<li class="${x === c.dung ? 'ok' : 'no'}"><details><summary>${x === c.dung ? 'Đúng' : 'Sai'} · ${esc(tenBai(c.bai))}</summary><pre class="qz-code">${hlPy(c.code)}</pre>
    <p>In ra <code>${esc(c.dung)}</code>.${x === c.dung ? '' : ` ${loiVan(c.nham.find((n) => n.ra === x).vi)}`}</p></details></li>`).join('')}</ol>
    ${bai.length ? `<div class="ar-on">${bai.map((b) => nutBai(b)).join('')}</div>` : ''}`;
}

/* ================= hành động ================= */
function doiThuCua(loai, ds) {
  if (chon.doi === 'khong') return null;
  const muc = MUC.find((m) => m.id === chon.doi) ?? MUC[0];
  const luot = chon.doi === 'ky-luc' && ds.de && kyLuc(tenDua(ds.de));
  if (luot) return { kieu: 'ky-luc', ten: 'Kỷ lục của bạn', lich: luot };
  return { kieu: 'may', ten: muc.ten, lich: lichMay(muc.id, loai, { soDong: ds.de?.giai.split('\n').length, tong: T.tongCua({ loai, de: ds.de?.ma }) }) };
}
const mucCuaTran = () => `${M.loai}/${M.de}`;
const daXemGiai = new Set(); // đề đã bỏ dở từ lúc mở trang: lời giải mẫu đã ở trên màn, nên vào lại bằng đường nào cũng chỉ ghi là cần gợi ý
function batDau(t) {
  raHtml = ''; doDang = null; hetDe = false;
  M = T.tao(t);
  if (daXemGiai.has(mucCuaTran())) M.goiY = true;
  T.cat(M);
  if (M.loai !== 'doan') void warmUp();
  ve();
}
/** Việc này làm mất thứ đang có: lần bấm đầu chỉ đổi chữ trên nút, lần sau mới làm. */
function chac(b, chu) {
  if (b.dataset.sure) return true;
  const cu = b.innerHTML; b.dataset.sure = '1'; b.textContent = chu; chanBam();
  setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.innerHTML = cu; } }, 4000);
  return false;
}
const boDoDang = (b) => !doDang || chac(b, 'Bài làm dở sẽ mất. Bấm lần nữa');
function vaoTran() {
  if (chon.loai === 'doan') { batDau({ loai: 'doan', cau: chonCau({ ...hoc, so: docSo().muc }).cau.map((c) => c.ma), doi: doiThuCua('doan', {}) }); return; }
  const { de } = deDangChon();
  batDau({ loai: chon.loai, de: de.ma, loi: chon.loai === 'bat' ? chonLoi(de, docSo().muc) : null, doi: doiThuCua(chon.loai, { de }) });
}
function xongTran(boCuoc = false, daThu) {
  T.ketThuc(M, { boCuoc, daThu });
  if (M.loai !== 'doan') {
    if (boCuoc) daXemGiai.add(mucCuaTran());
    ghi(mucCuaTran(), ketQuaCua({ xong: !boCuoc, soLanSai: M.soLanSai, goiY: M.goiY }), Date.now(), M.saiCuoi?.cho?.loi);
    if (!boCuoc && !M.goiY) ghiLuot(T.tenLuot(M), M.moc);
  }
  T.cat(M);
  ve();
}
const LAM = {
  online: () => ctx.vaoOnline?.(),
  loai: (b) => { chon.loai = b.dataset.id; deMa = null; hetDe = false; luuChon(); ve(); root.querySelector(`[data-lam="loai"][data-id="${chon.loai}"]`)?.focus(); },
  doi: (b) => { chon.doi = b.dataset.id; luuChon(); ve(); root.querySelector(`[data-lam="doi"][data-id="${chon.doi}"]`)?.focus(); },
  'theo-du-lieu': () => doiBai(null),
  'de-khac': () => {
    const ds = xepDe(chon.loai, { ...hoc, so: docSo().muc }), i = ds.findIndex((x) => x.de.ma === deDangChon().de.ma);
    deMa = ds[(i + 1) % ds.length].de.ma; ve(); root.querySelector('[data-lam="de-khac"]')?.focus();
  },
  'chon-de': (b) => { deMa = b.dataset.id; ve(); $('.ar-de-chon').scrollIntoView({ block: 'nearest' }); $('#arVao').focus({ preventScroll: true }); },
  'lam-tiep': () => { M = doDang; doDang = null; chayTiep(); veLaiKetQua(); if (M.loai !== 'doan') void warmUp(); ve(); },
  'bo-do': () => { doDang = null; T.cat(null); ve(); },
  vao: (b) => { if (boDoDang(b)) vaoTran(); },
  'chay-thu': () => void chayThu(),
  nop: () => void nop(),
  dung: (b) => { if (chac(b, 'Bấm lần nữa để dừng')) xongTran(true); },
  'vi-sao': viSao,
  'goi-y': () => {
    const de = T.deCua(M), l = T.loiCua(M), lan2 = M.goiY;
    M.goiY = true;
    if (lan2) M.oVao = l.ca.vao;
    T.cat(M);
    raHtml = lan2 ? `<p>Thử đầu vào này: <code>${esc(viVao(de, l.ca.vao))}</code>. Đã điền sẵn ở trên.</p>`
      : `<p>Nhìn kỹ dòng ${l.dong}, đã tô sáng ở trên. Đầu vào nào làm riêng dòng đó tính khác ý đề?</p><button type="button" class="btn ghost" data-lam="goi-y">Cho tôi đầu vào luôn</button>`;
    ve(); veRa(raHtml);
  },
  'tra-loi': (b) => {
    const c = T.cauCua(M); if (T.dangXem(M)) return;
    ghi(`doan/${c.ma}`, T.traLoi(M, dapAn(c)[Number(b.dataset.id)]) ? 'tu-lam' : 'chua-duoc');
    T.cat(M); ve();
    $('#arCauTiep').focus({ preventScroll: true }); $('#arGiai').scrollIntoView({ block: 'nearest' });
  },
  'cau-tiep': () => {
    if (M.i + 1 >= M.cau.length) { xongTran(); return; }
    M.i++; T.choiTiep(M); T.cat(M); ve(); root.scrollTop = 0; ngam(root.querySelector('.qz-card h2'));
  },
  tiep: () => {
    deMa = null;
    if (M.loai !== chon.loai) { chon.loai = M.loai; luuChon(); }
    // Đề vừa bỏ dở đứng đầu danh sách gợi ý, nên phải tránh nó ra thì "Đề khác" mới là đề khác
    const ke = chon.loai === 'doan' ? null : xepDe(chon.loai, { ...hoc, so: docSo().muc }).find((x) => x.de.ma !== M.de);
    if (chon.loai === 'doan' || (ke && !ke.xong)) { deMa = ke?.de.ma ?? null; vaoTran(); return; }
    M = null; T.cat(null); hetDe = true; ve(); $('#arBaiDaHoc').focus({ preventScroll: true });
  },
  // Bỏ dở rồi thử lại thì không đua với ai: đồng hồ là thứ cuối cùng người vừa vướng cần thấy.
  'lam-lai': () => {
    const { loai, de, loi, cau } = M, luot = loai !== 'doan' && kyLuc(T.tenLuot(M));
    batDau({ loai, de, loi, cau, doi: !M.doi || M.het.boCuoc ? null : { kieu: 'ky-luc', ten: luot ? 'Kỷ lục của bạn' : 'Lượt trước của bạn', lich: luot || M.moc } });
  },
  've-sanh': () => { M = null; deMa = null; T.cat(null); ve(); },
  'nhan-thach': (b) => { if (!boDoDang(b)) return; const t = thach; boThach(); chon.loai = t.loai; batDau({ ...t, doi: { kieu: 'ban', ten: t.ten || 'Người gửi', lich: t.lich } }); },
  'bo-thach': () => { boThach(); ve(); },
  'mo-thach': (b) => { const o = $('#arThach'); o.hidden = !o.hidden; b.setAttribute('aria-expanded', String(!o.hidden)); if (!o.hidden) { o.scrollIntoView({ block: 'nearest' }); if (!COARSE.matches) $('#arTen').focus({ preventScroll: true }); } },
  'gui-thach': async (b) => {
    const url = new URL('/goc-hoc/may-tinh/arena.html', location.origin);
    url.hash = maHoa({ loai: M.loai, de: M.de ?? undefined, loi: M.loi ?? undefined, cau: M.cau ?? undefined, ten: $('#arTen').value, lich: M.moc });
    try {
      if (navigator.share && COARSE.matches) { await navigator.share({ title: 'Đấu trường PE', url: url.href }); return; }
      await navigator.clipboard.writeText(url.href); toast('Đã chép đường dẫn. Dán vào tin nhắn để gửi.');
    } catch (e) {
      if (e?.name === 'AbortError') return;
      // Trình duyệt nằm trong ứng dụng nhắn tin hay chặn chép: đưa đường dẫn ra để người chơi giữ tay mà chép.
      const o = document.createElement('input');
      o.className = 'ar-duongdan'; o.readOnly = true; o.value = url.href; o.setAttribute('aria-label', 'Đường dẫn thách bạn bè');
      const p = document.createElement('p');
      p.textContent = 'Trình duyệt không cho chép tự động. Bạn chép đường dẫn trong ô dưới đây nhé.';
      b.replaceWith(p, o); o.focus(); o.select(); o.scrollIntoView({ block: 'nearest' });
    }
  },
};
function boThach() { thach = null; boHash(); }
let chanToi = 0;
function chanBam() { chanToi = performance.now() + 350; }
function bam(e) {
  if (e.detail > 1 && performance.now() < chanToi) { e.preventDefault(); return; }
  const b = e.target.closest?.('[data-lam]');
  if (b && root.contains(b) && !b.disabled) LAM[b.dataset.lam](b);
}
function phim(e) {
  if (man !== 'tran' || M?.loai !== 'doan' || !['1', '2', '3', '4'].includes(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
  root.querySelectorAll('.qz-opt')[Number(e.key) - 1]?.click();
}
