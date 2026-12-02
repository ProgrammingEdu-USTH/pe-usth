/* Khái niệm cốt lõi của khoá học nằm sau mỗi bài thực hành ngữ cảnh (tập Quán Mây, vụ việc, phòng SQL AD01).
 *
 * VÌ SAO CÓ TỆP NÀY: người học làm xong một tập mà không biết "việc mình vừa làm" tên là gì và nằm ở đâu trong khoá. Tên khái niệm
 * chỉ hiện ở màn Đúc kết. Tệp này gắn mỗi tập và mỗi chặng của vụ việc với khái niệm của khoá, và cho mỗi khái niệm một chip bấm được:
 * mở ra giải thích ngắn, các bài CỦA CHÚNG TA dạy nó, và vị trí trên bản đồ lộ trình.
 *
 * KHÔNG ĐI QUA T()/O(): chữ ở đây là thuật ngữ của KHOÁ nên CỐ ĐỊNH, gói sở thích (themes.js) không được đổi. Vì thế tệp này
 * không gọi hàm O/T nào và `scripts/quan-may-strings.mjs` không kiểm kê nó. Chữ ở đây chỉ có tiếng Việt, kể cả khi giao diện Quán Mây
 * đang ở tiếng Anh: tên bài học của khoá vốn là tiếng Việt.
 *
 * TỆP TỰ CHỨA: không module, không gọi mạng, không lưu gì. Phòng SQL (/lab-sql/ad01.html) KHÔNG nạp quan-may.js nên tệp này tự dựng DOM
 * bằng hàm riêng, và ở đây không có gì phụ thuộc quan-may.js.
 *
 * SỐ BÀI: `no` là thứ tự bài trong CẢ khoá (đếm từ 1), liên kết sâu là /lesson/<khoa>?lesson=<no-1>. `ma` và `ten` chép từ
 * doc-courses.json (database, database_advanced, machine_learning) và curricula.json (python_advanced). Test khai-niem.test.mjs đối chiếu
 * từng bài với hai tệp đó: đổi tên hay dịch số bài là đỏ.
 *
 * `nut` là id một nút trên bản đồ lộ trình (/lo-trinh#<nut>), `nghe` là id một mục trong MUC của lộ trình nghề Backend
 * (/lo-trinh/backend#<nghe>). Cả hai có thể thiếu.
 */
(function () {
  'use strict';

  const KHOA = { python_advanced: 'Python', database: 'Database', database_advanced: 'Database Advanced', machine_learning: 'Machine Learning' };

  /* [khoá, mã, số bài trong cả khoá, tên bài] */
  const BAI = {
    CT03: ['python_advanced', 'CT03', 134, 'Scheduler, PCB và các hàng đợi'],
    CT04: ['python_advanced', 'CT04', 135, 'FCFS và SJF: thứ tự đến khác độ dài việc'],
    CT05: ['python_advanced', 'CT05', 136, 'SRTF, deadline và các mức ưu tiên'],
    CT06: ['python_advanced', 'CT06', 137, 'Round Robin và time quantum'],
    S04: ['database', 'S04', 16, 'SELECT, WHERE và biểu thức'],
    S07: ['database', 'S07', 19, 'COUNT, SUM, GROUP BY và HAVING'],
    S08: ['database', 'S08', 20, 'INNER JOIN và cardinality của kết quả'],
    S09: ['database', 'S09', 21, 'OUTER JOIN, self join và điều kiện ON'],
    S12: ['database', 'S12', 24, 'INSERT, UPDATE, DELETE và transaction đầu tiên'],
    S13: ['database', 'S13', 25, 'Views, schema và authorization'],
    S16: ['database', 'S16', 28, 'CTE đệ quy và truy vấn cây'],
    S18: ['database', 'S18', 30, 'Gọi SQL từ chương trình và parameter binding'],
    A05: ['database', 'A05', 44, 'SQL injection, quyền và mã hóa'],
    I04: ['database', 'I04', 52, 'Index có thứ tự và B+ tree'],
    AD01: ['database_advanced', 'AD01', 1, 'Hợp đồng kết quả và tính đúng ngữ nghĩa SQL'],
    ML15: ['machine_learning', 'ML15', 15, 'Tính metric phân loại từ confusion matrix và chọn metric theo chi phí lỗi'],
    ML16: ['machine_learning', 'ML16', 16, 'Giải thích sự thay đổi TPR/FPR theo threshold và ý nghĩa AUC'],
    ML17: ['machine_learning', 'ML17', 17, 'Chẩn đoán underfitting/overfitting qua sai số train và dữ liệu mới'],
  };
  const bai = (...maBai) => maBai.map((m) => ({ khoa: BAI[m][0], ma: BAI[m][1], no: BAI[m][2], ten: BAI[m][3] }));
  const kn = (term, nghia, maBai, nut, nghe) => ({ term, nghia, bai: bai(...maBai), nut: nut || null, ...(nghe ? { nghe } : {}) });

  const KHAI_NIEM = {
    /* ---- có bài của chúng ta ---- */
    'cpu-lap-lich': kn('Lập lịch CPU',
      'Hệ điều hành quyết định tiến trình nào được dùng CPU, theo thứ tự nào và trong bao lâu. Việc ngắn đứng trước (SJF) giảm thời gian chờ trung bình; việc dài đứng đầu hàng làm cả hàng chờ theo (hiệu ứng convoy); Round Robin chia lượt cho phản hồi nhanh, nhưng mỗi lần đổi lượt tốn một lần chuyển ngữ cảnh.',
      ['CT03', 'CT04', 'CT06'], 'py-he-dieu-hanh'),
    'cpu-han-chot': kn('Lập lịch có hạn chờ',
      'Mỗi khách chỉ chờ được tới một lúc nào đó, giống tiến trình có deadline. Xếp việc sao cho ít việc trễ hạn nhất, thay vì chỉ "đến trước làm trước" hay "ngắn trước".',
      ['CT04', 'CT05'], 'py-he-dieu-hanh'),
    'sql-select-where': kn('SELECT và WHERE',
      'SELECT chọn cột cần xem, WHERE giữ lại những hàng thoả điều kiện. Một hàng có NULL ở cột đang so sánh thì không bao giờ khớp.',
      ['S04'], 'db-sql', 'select'),
    'sql-group-by': kn('GROUP BY và HAVING',
      'GROUP BY gộp các hàng cùng giá trị thành một nhóm để COUNT, SUM tính theo nhóm. WHERE lọc hàng trước khi gộp, HAVING lọc nhóm sau khi gộp.',
      ['S07'], 'db-sql', 'gom-nhom'),
    'sql-update': kn('UPDATE và DELETE',
      'UPDATE sửa các hàng đang có, DELETE xoá chúng. Thiếu WHERE thì lệnh đụng tới cả bảng, nên phải thử bằng SELECT cùng điều kiện trước.',
      ['S12'], 'db-sql'),
    'sql-injection': kn('SQL injection và truy vấn tham số',
      'Ghép chữ người dùng nhập vào câu lệnh thì dữ liệu biến thành lệnh. Truy vấn tham số giữ hai thứ tách nhau: câu lệnh đi một đường, giá trị đi một đường, nên chữ nhập vào không bao giờ được hiểu là lệnh.',
      ['A05', 'S18'], 'db-ung-dung', 'sql-injection'),
    'index-btree': kn('Chỉ mục và tìm kiếm nhị phân',
      'Tìm trong dữ liệu đã sắp xếp thì mỗi bước bỏ đi một nửa, nên một trăm nghìn đơn chỉ cần tối đa 17 bước. Chỉ mục của cơ sở dữ liệu (B+ tree) dựa trên đúng ý này.',
      ['I04'], 'db-luu-tru', 'chi-muc'),
    'phan-quyen': kn('Quyền tối thiểu',
      'Mỗi vai chỉ được cấp đúng quyền cần cho việc của mình, không hơn. Trong cơ sở dữ liệu đó là cấp và thu hồi quyền theo từng bảng, từng thao tác.',
      ['S13'], 'db-sql', 'phan-quyen'),
    'ml-nguong': kn('Ngưỡng báo động, báo nhầm và bỏ sót',
      'Hạ ngưỡng thì bắt thêm tấn công thật (TPR tăng) nhưng cũng báo nhầm thêm (FPR tăng). Chọn ngưỡng là chọn mức đánh đổi giữa hai loại lỗi, theo chi phí của từng loại.',
      ['ML15', 'ML16'], 'ml-danh-gia'),
    'ml-chinh-xac': kn('Độ chính xác (precision) và độ phủ (recall)',
      'Precision: trong các dòng bạn đánh dấu, bao nhiêu dòng thật sự là tấn công. Recall: trong các dòng tấn công thật, bạn bắt được bao nhiêu. Cả hai tính từ confusion matrix.',
      ['ML15', 'ML16'], 'ml-danh-gia'),
    'ml-khai-quat': kn('Khái quát hoá và quá khớp',
      'Luật vừa khít dữ liệu tuần này chưa chắc đúng với tuần sau. Sai số thấp trên dữ liệu đã thấy mà cao trên dữ liệu mới là dấu hiệu quá khớp (overfitting).',
      ['ML17'], 'ml-danh-gia'),

    /* ---- phòng thực hành SQL AD01 ---- */
    'lab-join': kn('JOIN và số hàng của kết quả',
      'JOIN ghép các bảng theo mã đơn. Nối hai bảng con vào cùng một bảng cha thì các hàng nhân với nhau: đơn 101 có 2 dòng hàng và 2 lần thanh toán nên ra 4 hàng, và tổng tiền bị cộng lặp.',
      ['AD01', 'S08'], 'adb-lap-luan', 'join'),
    'lab-left-join': kn('LEFT JOIN',
      'LEFT JOIN giữ mọi hàng của bảng bên trái, kể cả hàng không có dòng nào khớp bên phải (các ô thiếu thành NULL). JOIN thường làm những đơn đó biến mất khỏi báo cáo.',
      ['S09', 'AD01'], 'db-sql', 'join'),
    'lab-null': kn('NULL',
      'NULL là chưa có số liệu, khác với 0: số 0 là đã biết đúng 0 đồng. Đơn chưa có thanh toán phải ra NULL, đổi thành 0 là nói điều chưa ai biết.',
      ['AD01', 'S09'], 'adb-lap-luan'),
    'lab-grain': kn('Grain (một hàng đại diện cho gì)',
      'Grain là điều một hàng của bảng đại diện cho. Báo cáo này cần một hàng cho một đơn. Nối hai bảng con làm grain đổi, nên phải gom mỗi nhánh về một hàng cho mỗi đơn rồi mới ghép.',
      ['AD01', 'S08'], 'adb-lap-luan'),
    'lab-cte': kn('CTE (WITH)',
      'WITH đặt tên cho một truy vấn con để dùng như một bảng tạm. Ở đây mỗi nhánh (dòng hàng, thanh toán) được gom về một hàng cho mỗi đơn trong một CTE, rồi mới LEFT JOIN vào bảng đơn.',
      ['AD01', 'S16'], 'adb-lap-luan'),

    /* ---- chưa có bài trên Programming EDU: nói thật, không gắn bừa vào bài gần giống ---- */
    'web-flexbox': kn('Bố cục Flexbox (CSS)',
      'Flexbox xếp các phần tử theo một trục chính và một trục phụ: justify-content chia chỗ theo trục chính, align-items căn theo trục phụ, flex-direction xoay hai trục.', []),
    'xac-suat-hang-doi': kn('Hàng đợi M/M/1',
      'Thời gian chờ không tăng đều: càng gần công suất tối đa, nó càng dựng đứng. Khách đến ngẫu nhiên, nên trung bình đủ sức vẫn có lúc dồn hàng.', []),
    'se-moscow': kn('Sắp ưu tiên yêu cầu (MoSCoW)',
      'Sức làm có hạn nên chọn việc theo giá trị cho người dùng, không theo món nghe hay nhất. MoSCoW chia việc thành phải có, nên có, có thì tốt và chưa làm lần này.', []),
    'mang-lan-ip': kn('Mạng LAN, địa chỉ IP, cổng mặc định',
      'Máy cùng mạng con nói chuyện trực tiếp; đi ra ngoài phải qua cổng mặc định. Mỗi máy cần một địa chỉ không trùng, và nên tách mạng khách khỏi máy quầy.', [], null, 'internet-hoat-dong'),
    'thuc-tap-star': kn('Kể chuyện kỹ thuật theo STAR',
      'Tình huống, việc cần làm, hành động, kết quả: kể một chuyện cụ thể, có con số đã đo và nói được giới hạn của việc mình làm.', []),
    'dieu-tra-bang-chung': kn('Đọc và chọn bằng chứng',
      'Đọc dữ liệu và chọn ra những manh mối thật sự liên quan tới khoản tiền mất, bỏ qua những thứ chỉ gây nhiễu.', []),
    'suy-luan-gio': kn('Suy luận theo mốc giờ',
      'Sắp các sự kiện theo thời gian, và tự tính những mốc không ghi sẵn từ mốc đã biết cộng khoảng cách.', []),
    'css-grid': kn('CSS Grid',
      'grid-template-areas đặt từng vùng vào ô của lưới. Mã sinh ra theo cách bạn tô mặt bằng 5×4.', []),
    'mo-phong-phan-vi': kn('Mô phỏng và phân vị',
      'Chạy thử nhiều lượt để ước lượng. Phân vị 95% nói 95% khách chờ không quá bao lâu: chặt hơn con số trung bình.', []),
    'phu-thuoc-uu-tien': kn('Phụ thuộc và ưu tiên',
      'Việc cần trước phải làm trước. Trong số việc làm được, chọn theo giá trị trên mỗi ngày công.', []),
    'mang-con-prefix': kn('Mạng con và prefix',
      'Một dải /24 chia được thành bốn mạng con /26: mỗi mạng đủ chỗ, đúng biên và không đè nhau.', [], null, 'internet-hoat-dong'),
    'tuong-lua-thu-tu': kn('Thứ tự luật tường lửa',
      'Gói tin được xử theo luật khớp đầu tiên, nên thứ tự luật quyết định kết quả. Gói không khớp luật nào bị bỏ.', []),
  };

  /* Tập và chặng nào dùng khái niệm nào. Vụ việc: mỗi phần tử là một chặng. */
  const THEO = {
    ep1: ['web-flexbox'],
    ep2: ['cpu-lap-lich'],
    ep3: ['sql-select-where', 'sql-group-by', 'sql-update'],
    ep4: ['xac-suat-hang-doi'],
    ep5: ['se-moscow'],
    ep6: ['mang-lan-ip'],
    ep7: ['index-btree'],
    ep8: ['sql-injection'],
    ep9: ['ml-nguong'],
    ep10: ['thuc-tap-star'],
    'case-a': [['dieu-tra-bang-chung'], ['sql-select-where', 'sql-group-by'], ['suy-luan-gio'], ['index-btree'], ['phan-quyen']],
    'case-b': [['cpu-han-chot'], ['css-grid'], ['mo-phong-phan-vi'], ['phu-thuoc-uu-tien']],
    'case-c': [['mang-con-prefix'], ['tuong-lua-thu-tu'], ['ml-chinh-xac'], ['ml-khai-quat']],
    lab: ['lab-join', 'lab-grain', 'lab-left-join', 'lab-null', 'sql-group-by', 'lab-cte'],
  };

  const DATA = { khoa: KHOA, khaiNiem: KHAI_NIEM, theo: THEO };
  const KHONG_CO_BAI = 'Chưa có bài trên Programming EDU.';

  /* Danh sách id khái niệm của một tập (`ep2`), một chặng (`case-a`, chặng 0-based) hay phòng SQL (`lab`).
     Vụ việc không có `chang` hợp lệ (màn hồ sơ -1, màn kết vụ) thì trả hợp của mọi chặng. */
  function of(key, chang) {
    const m = THEO[key];
    if (!m) return [];
    if (!Array.isArray(m[0])) return m.slice();
    const stage = Number.isInteger(chang) && chang >= 0 && chang < m.length ? m[chang] : null;
    return stage ? stage.slice() : [...new Set(m.flat())];
  }

  /* ---------- DOM ---------- */
  function el(tag, props, ...kids) {
    const node = document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k === 'class') node.className = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? '' : v);
    });
    kids.flat(3).forEach((c) => { if (c != null && c !== false) node.append(c.nodeType ? c : document.createTextNode(c)); });
    return node;
  }

  const lessonHref = (b) => `/lesson/${b.khoa}?lesson=${b.no - 1}`;
  const lessonText = (b) => `Bài ${b.no} · ${b.ten}`;
  /* Người học đang làm dở một bài ở trang không lưu tiến độ (phòng SQL) thì mở bài học ở tab mới; Quán Mây tự nhớ nên mở cùng tab. */
  const api = { DATA, of, chip, row, where, close, tabMoi: false };
  function linkAttrs() { return api.tabMoi ? { target: '_blank', rel: 'noopener' } : {}; }

  /* Một đường liên kết tới bài học, dùng chung cho hộp thoại và khối "nằm ở đâu". */
  function lessonLink(b) {
    return el('a', { class: 'kn-bai-link', href: lessonHref(b), ...linkAttrs() },
      el('span', {}, lessonText(b)), el('small', {}, `${KHOA[b.khoa]} · ${b.ma}${api.tabMoi ? ' · mở tab mới' : ''}`));
  }
  function extraLinks(c) {
    return [
      c.nut ? el('li', {}, el('a', { href: `/lo-trinh#${c.nut}`, ...linkAttrs() }, 'Xem trên bản đồ lộ trình')) : null,
      c.nghe ? el('li', {}, el('a', { href: `/lo-trinh/backend#${c.nghe}`, ...linkAttrs() }, 'Gặp lại ở lộ trình nghề Backend')) : null,
    ].filter(Boolean);
  }

  /* ---------- hộp thoại dùng chung ---------- */
  let pop = null, title = null, body = null, opener = null, wired = false;

  function build() {
    title = el('h2', { id: 'kn-title', class: 'kn-title', tabindex: '-1' });
    body = el('div', { class: 'kn-body' });
    const shut = el('button', { type: 'button', class: 'kn-dong', onclick: () => close() }, 'Đóng');
    pop = el('div', { class: 'kn-pop', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'kn-title', hidden: true },
      el('div', { class: 'kn-grip', 'aria-hidden': 'true' }), title, body, shut);
    pop.addEventListener('keydown', trap);
    document.body.append(pop);
  }

  function fill(id) {
    const c = KHAI_NIEM[id];
    title.textContent = c.term;
    const lessons = c.bai.length
      ? [el('h3', { class: 'kn-h' }, 'Bài học trên Programming EDU'), el('ul', { class: 'kn-bai' }, c.bai.map((b) => el('li', {}, lessonLink(b))))]
      : [el('p', { class: 'kn-none' }, KHONG_CO_BAI)];
    const more = extraLinks(c);
    body.replaceChildren(el('p', { class: 'kn-nghia' }, c.nghia), ...lessons, more.length ? el('ul', { class: 'kn-more' }, more) : null);
  }

  function place() {
    const sheet = window.matchMedia && window.matchMedia('(max-width: 559.98px)').matches;
    pop.classList.toggle('kn-sheet', !!sheet);
    pop.style.left = pop.style.top = pop.style.width = '';
    if (sheet) return;
    const r = opener.getBoundingClientRect();
    const w = Math.min(400, window.innerWidth - 24);
    pop.style.width = w + 'px';
    pop.style.left = Math.max(12, Math.min(r.left, window.innerWidth - w - 12)) + window.scrollX + 'px';
    const h = pop.offsetHeight;
    const below = r.bottom + 8 + h <= window.innerHeight, above = r.top - 8 - h >= 8;
    pop.style.top = (below || !above ? r.bottom + 8 : r.top - 8 - h) + window.scrollY + 'px';
  }

  /* Tiêu đề có tabindex=-1 (nhận focus bằng mã, không nằm trong thứ tự Tab) nên "đầu" và "cuối" vòng Tab là liên kết đầu và nút Đóng. */
  function tabbables() { return [...pop.querySelectorAll('a[href], button:not([disabled])')]; }
  /* Tab quay vòng trong hộp thoại: hộp nằm cuối trang nên nếu không giữ thì Tab đi mất khỏi nó. */
  function trap(e) {
    if (e.key !== 'Tab') return;
    const list = tabbables();
    const first = list[0], last = list[list.length - 1], now = document.activeElement;
    if (e.shiftKey && (now === first || now === title)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && now === last) { e.preventDefault(); first.focus(); }
  }
  function onKey(e) { if (e.key === 'Escape' && pop && !pop.hidden) { e.preventDefault(); close(); } }
  function onDown(e) {
    if (!pop || pop.hidden || pop.contains(e.target) || (opener && opener.contains(e.target))) return;
    const back = opener;
    close(false);
    /* Bấm vào chỗ không nhận focus thì trả focus về chip; bấm vào ô nhập hay nút khác thì để nó giữ focus của nó. */
    setTimeout(() => { if (back && back.isConnected && (!document.activeElement || document.activeElement === document.body)) back.focus(); }, 0);
  }

  function open(chipEl, id) {
    if (!pop) build();
    if (!wired) {
      wired = true;
      document.addEventListener('keydown', onKey, true);
      document.addEventListener('pointerdown', onDown, true);
      window.addEventListener('hashchange', () => close(false));
      window.addEventListener('resize', () => { if (pop && !pop.hidden && opener && opener.isConnected) place(); });
    }
    if (opener && opener !== chipEl) opener.setAttribute('aria-expanded', 'false');
    opener = chipEl;
    fill(id);
    pop.hidden = false;
    pop.dataset.kn = id;
    opener.setAttribute('aria-expanded', 'true');
    place();
    title.focus();
  }

  /* `trave` = false: đóng mà không đưa focus về chip (đổi màn, đổi hash, bấm ra ngoài). */
  function close(trave) {
    if (!pop || pop.hidden) return;
    const back = opener;
    pop.hidden = true;
    if (back) back.setAttribute('aria-expanded', 'false');
    opener = null;
    if (trave === false) return;
    /* Chip có thể đã bị vẽ lại (ô lọc của tập 3 dựng lại mỗi lần đổi): tìm chip cùng khái niệm đang có trên trang. */
    const live = back && back.isConnected ? back : document.querySelector(`.kn-chip[data-kn="${pop.dataset.kn}"]`);
    if (live) live.focus();
  }

  function toggle(chipEl, id) {
    if (pop && !pop.hidden && opener === chipEl) close();
    else open(chipEl, id);
  }

  /* Chip: một nút bấm mở hộp thoại. KHÔNG bao giờ đặt trong một nút khác. `opts.kw` = kiểu chữ mã (WHERE, GROUP BY). */
  function chip(id, label, opts) {
    const c = KHAI_NIEM[id];
    if (!c) throw new Error('khái niệm lạ: ' + id);
    const b = el('button', {
      type: 'button', class: 'kn-chip' + (opts && opts.kw ? ' kn-kw' : ''), 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'data-kn': id,
    }, label || c.term);
    b.addEventListener('click', () => toggle(b, id));
    /* Chip vẽ lại khi hộp thoại của chính nó đang mở (ô lọc tập 3): chip mới nhận vai chip đang mở. */
    if (pop && !pop.hidden && pop.dataset.kn === id) {
      Promise.resolve().then(() => { if (pop && !pop.hidden && b.isConnected && opener && opener !== b && !opener.isConnected) { opener = b; b.setAttribute('aria-expanded', 'true'); } });
    }
    return b;
  }

  /* Hàng "Khái niệm đang dùng" nằm dưới sân chơi. Ngoài vùng `stage` nên không bị mất khi chặng vẽ lại. */
  function row(key, chang) {
    const ids = of(key, chang);
    const node = el('div', { class: 'kn-row', role: 'group', 'aria-label': 'Khái niệm đang dùng', 'data-kn-row': key }, el('b', { class: 'kn-lab' }, 'Khái niệm đang dùng'));
    ids.forEach((id) => node.append(chip(id)));
    return node;
  }

  /* Khối "Khái niệm này nằm ở đâu" cho màn Đúc kết: liệt kê thẳng các bài, không cần mở hộp thoại. */
  function where(key, chang) {
    const node = el('section', { class: 'kn-where', 'aria-label': 'Khái niệm này nằm ở đâu' }, el('h3', {}, 'Khái niệm này nằm ở đâu'));
    of(key, chang).forEach((id) => {
      const c = KHAI_NIEM[id];
      const more = extraLinks(c);
      node.append(el('div', { class: 'kn-where-item' }, el('b', {}, c.term),
        c.bai.length ? el('ul', { class: 'kn-bai' }, c.bai.map((b) => el('li', {}, lessonLink(b)))) : el('p', { class: 'kn-none' }, KHONG_CO_BAI),
        more.length ? el('ul', { class: 'kn-more' }, more) : null));
    });
    return node;
  }

  window.PEKhaiNiem = api;
})();
