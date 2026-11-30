// THỬ PICK LÊN MAIN — một lệnh trả lời "commit nào của nhánh này đưa lên main sạch", và dựng sẵn chuỗi commit đó.
//
// KHÔNG đụng thư mục làm việc, không đổi nhánh, không push: chỉ tạo đối tượng git (merge-tree + commit-tree). Cuối
// cùng in ra một SHA nằm ngay trên `tester/main`; muốn đưa lên thì tự gõ lệnh được in.
//
//   node scripts/thu-pick-main.mjs                       # mọi commit đáng pick kể từ mốc quy ước
//   node scripts/thu-pick-main.mjs <sha> <sha> ...       # đúng những commit này, theo thứ tự
//   node scripts/thu-pick-main.mjs --goc origin/main --tu <sha> --nhanh pick/dai
//
// LUẬT:
//  · SỔ MỐC (AGENTS.md, BAY-DA-GAP.md, sổ ngưỡng) luôn giữ bản của nhánh đích — số ca của hai nhánh khác nhau, và
//    main tự đo lại sau khi nhận. Commit trộn số mốc với mã vì thế vẫn pick được.
//  · Khi không chỉ đích danh: bỏ commit merge, commit "moc:", commit gắn "[chi-chiem-tinh]".
//  · Commit xung đột ở tệp khác thì BÁO và bỏ qua; commit sau nó có thể đổ theo (phụ thuộc) — đọc bảng từ trên xuống.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SO_MOC = ['AGENTS.md', 'BAY-DA-GAP.md', 'scripts/nguong-mot-chieu.json'];
/** Commit đầu tiên viết theo quy ước tách số mốc (sau khi gộp main ngày 30/11/2026). */
const TU_MAC_DINH = '7643e4cb';

const git = (args, env) => execFileSync('git', args, { encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 64 * 1024 * 1024 }).trim();

function thamSo(argv) {
  const o = { goc: 'tester/main', tu: TU_MAC_DINH, nhanh: null, commit: [] };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--goc') o.goc = argv[(i += 1)];
    else if (argv[i] === '--tu') o.tu = argv[(i += 1)];
    else if (argv[i] === '--nhanh') o.nhanh = argv[(i += 1)];
    else if (argv[i].startsWith('--')) throw new Error(`tham số lạ: ${argv[i]}`);
    else o.commit.push(argv[i]);
  }
  return o;
}

/** Cây gộp của `c` lên `dau`; trả { cay, xungDot }. */
function gop(dau, c) {
  const r = spawnSync('git', ['merge-tree', '--write-tree', '--name-only', '--no-messages', `--merge-base=${c}^`, dau, c], { encoding: 'utf8' });
  if (r.status !== 0 && r.status !== 1) throw new Error(`git merge-tree hỏng: ${r.stderr}`);
  const dong = r.stdout.split('\n').filter(Boolean);
  return { cay: dong[0], xungDot: r.status === 1 ? dong.slice(1) : [] };
}

/** Trả cây `cay` nhưng mọi tệp sổ mốc lấy đúng như ở `dau`. */
function giuSoMoc(cay, dau) {
  const thu = mkdtempSync(join(tmpdir(), 'pick-'));
  const env = { GIT_INDEX_FILE: join(thu, 'index') };
  try {
    git(['read-tree', cay], env);
    for (const tep of SO_MOC) {
      const m = /^(\d+) blob ([0-9a-f]+)\t/.exec(git(['ls-tree', dau, '--', tep]));
      if (m) git(['update-index', '--add', '--cacheinfo', `${m[1]},${m[2]},${tep}`], env);
      else git(['update-index', '--force-remove', tep], env);
    }
    return git(['write-tree'], env);
  } finally {
    rmSync(thu, { recursive: true, force: true });
  }
}

function chay(argv) {
  const o = thamSo(argv);
  let dau = git(['rev-parse', `${o.goc}^{commit}`]);
  const chiDinh = o.commit.length > 0;
  const ds = chiDinh
    ? o.commit.map((c) => git(['rev-parse', `${c}^{commit}`]))
    : git(['rev-list', '--reverse', '--topo-order', '--first-parent', `${o.tu}..HEAD`]).split('\n').filter(Boolean);
  const bang = [];
  let nhan = 0;
  for (const c of ds) {
    const [cha, de, tg, thu, ngay] = git(['show', '-s', '--format=%P%x1f%s%x1f%an%x1f%ae%x1f%aI', c]).split('\x1f');
    const ghi = (ket) => bang.push(`${c.slice(0, 8)}  ${ket.padEnd(26)} ${de}`);
    if (cha.includes(' ')) { ghi('bỏ: commit gộp'); continue; }
    if (!chiDinh && de.startsWith('moc:')) { ghi('bỏ: chỉ số mốc'); continue; }
    if (!chiDinh && de.includes('[chi-chiem-tinh]')) { ghi('bỏ: chỉ cho nhánh'); continue; }
    const { cay, xungDot } = gop(dau, c);
    const that = xungDot.filter((t) => !SO_MOC.includes(t));
    if (that.length) { ghi('XUNG ĐỘT'); for (const t of that) bang.push(`            ↳ ${t}`); continue; }
    const sach = giuSoMoc(cay, dau);
    if (sach === git(['rev-parse', `${dau}^{tree}`])) { ghi('bỏ: main đã có / rỗng'); continue; }
    const than = git(['show', '-s', '--format=%B', c]);
    dau = git(['commit-tree', sach, '-p', dau, '-m', `${than}\n\n(cherry picked from commit ${c})`], {
      GIT_AUTHOR_NAME: tg, GIT_AUTHOR_EMAIL: thu, GIT_AUTHOR_DATE: ngay,
    });
    nhan += 1;
    ghi('sạch');
  }
  console.log(bang.join('\n'));
  const thieu = Number(git(['rev-list', '--count', `HEAD..${o.goc}`]));
  if (thieu) console.log(`\nLƯU Ý: nhánh này đang thiếu ${thieu} commit của ${o.goc} — gộp vào trước khi làm tiếp.`);
  if (!nhan) { console.log('\nKhông có commit nào để đưa lên.'); return; }
  if (o.nhanh) { git(['branch', o.nhanh, dau]); console.log(`\nĐã tạo nhánh ${o.nhanh} tại ${dau.slice(0, 8)}.`); }
  console.log(`\n${nhan} commit xếp sẵn trên ${o.goc}, đỉnh ${dau.slice(0, 8)}. Chưa push gì. Để đưa lên một nhánh thử:`);
  console.log(`  git push tester ${dau}:refs/heads/pick-chiem-tinh`);
  console.log('Sau khi main nhận: đo lại số mốc ở main (node scripts/dem-ca-test.mjs) rồi chạy bậc thang.');
}

chay(process.argv.slice(2));
