#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const GOC = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const TRANG = process.env.PE_PROD_URL || 'https://www.programmingedu.io.vn/';
const NHANH = process.env.PE_PROD_BRANCH || 'tester/main';

const git = (...a) =>
  execFileSync('git', a, {
    cwd: GOC,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();

function mocSo() {
  try {
    return { ref: NHANH, sha: git('rev-parse', '--short', NHANH) };
  } catch {
    return { ref: 'HEAD', sha: git('rev-parse', '--short', 'HEAD') };
  }
}

async function docLive() {
  const res = await fetch(TRANG, { redirect: 'follow', headers: { connection: 'close' } });
  const html = await res.text();
  const m = html.match(/<meta\s+name="pe-build"\s+content="([^"]*)"/);
  return {
    sha: m ? m[1] : null,
    asset: (html.match(/edu-theme\.css\?v=([0-9a-z-]+)/) ?? [])[1] ?? null,
  };
}

const TEP_ASSET = 'frontend/src/lib/assetVersion.ts';

const assetCucBo = (() => {
  const v = readFileSync(join(GOC, ...TEP_ASSET.split('/')), 'utf8');
  return (v.match(/ASSET_VERSION = '([^']+)'/) ?? [])[1] ?? null;
})();

function khoangTuAsset(gia_tri) {
  if (!gia_tri) return null;
  let shas;
  try {
    shas = git('log', '--reverse', '--format=%H', '--', TEP_ASSET).split('\n').filter(Boolean);
  } catch {
    return null;
  }
  const moc = [];
  for (const sha of shas) {
    let v;
    try {
      v = git('show', `${sha}:${TEP_ASSET}`);
    } catch {
      continue;
    }
    const m = v.match(/ASSET_VERSION = '([^']+)'/);
    if (m) moc.push({ sha: sha.slice(0, 7), gia_tri: m[1] });
  }
  let i = -1;
  for (let k = 0; k < moc.length; k += 1) if (moc[k].gia_tri === gia_tri) i = k;
  if (i < 0) return null;

  const duoi = moc[i].sha;
  const tren = i + 1 < moc.length ? moc[i + 1].sha : null;
  let soCommit = null;
  try {
    soCommit = Number(git('rev-list', '--count', `${duoi}..${tren ?? NHANH}`));
  } catch {
    soCommit = null;
  }
  return { duoi, tren, soCommit };
}

const doiHoi = process.argv.includes('--doi-hoi-moi-nhat');
let khoang = null;
const moc = mocSo();
const loi = [];
const nhac = [];
let live = null;

try {
  live = await docLive();
} catch (e) {
  nhac.push(`Không gọi được ${TRANG} (${e.message}). Cổng này cần mạng — offline thì bỏ qua.`);
}

let sauLung = null;
if (live?.sha && /^[0-9a-f]{7}$/.test(live.sha)) {
  if (moc.sha.startsWith(live.sha)) {
    nhac.push(`Production ĐANG chạy đúng ${moc.ref} (${moc.sha}).`);
  } else {
    try {
      sauLung = Number(git('rev-list', '--count', `${live.sha}..${moc.ref}`));
    } catch {
      sauLung = null;
    }
    const cau =
      `Production chạy ${live.sha}, còn ${moc.ref} ở ${moc.sha}` +
      (sauLung === null ? '' : ` — sau lưng ${sauLung} commit`) +
      '. Deploy là việc của chủ dự án; đây chỉ là phép đo.';
    (doiHoi ? loi : nhac).push(cau);
  }
} else if (live) {
  khoang = khoangTuAsset(live.asset);
  nhac.push(
    `Production KHÔNG có thẻ <meta name="pe-build"> — nó đang chạy một bản dựng CŨ HƠN ` +
      `commit thêm thẻ này. Dấu phụ: ASSET_VERSION live ${live.asset ?? '(không đọc được)'} ` +
      `so với ${assetCucBo} ở cây mã.`,
  );
  if (khoang) {
    nhac.push(
      `KHOẢNG suy ra được: production nằm ĐÂU ĐÓ trong ${khoang.soCommit ?? '?'} commit của ` +
        `[${khoang.duoi} … ${khoang.tren ?? NHANH}). ` +
        `${khoang.duoi} chỉ là CẬN DƯỚI — commit ĐƯA VÀO chuỗi đó — KHÔNG phải bản đang chạy. ` +
        `Muốn biết chính xác: xem dashboard, hoặc gọi HEAD một tệp mà một commit đã XOÁ cùng ` +
        `một tệp chính commit đó GIỮ (dấu NỘI DUNG, không ai phải nhớ bump nó).`,
    );
  }
  if (doiHoi) loi.push('Chưa thấy dấu build trên production — chưa deploy bản có thẻ meta.');
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ moc, live, assetCucBo, khoang, sauLung, loi, nhac }, null, 2));
} else {
  console.log('ĐÃ DEPLOY CHƯA');
  console.log(`   mốc so     : ${moc.ref} = ${moc.sha}`);
  console.log(`   production : ${live?.sha ?? '(không đọc được)'}  ·  asset ${live?.asset ?? '—'}`);
  console.log(`   cây mã     : asset ${assetCucBo}`);
  for (const m of nhac) console.log(`\n   ${m}`);
  console.log(
    '\nGIỚI HẠN: cổng này so SHA trên dây với một NHÁNH, không chứng minh ' +
      'bản dựng đó đúng với cây mã (ai build tay từ chỗ khác thì nó mù). Và nó ' +
      'CẢNH BÁO chứ không đỏ, trừ khi gọi kèm --doi-hoi-moi-nhat.',
  );
  for (const m of loi) console.error(`LỖI: ${m}`);
  if (loi.length) console.log(`\n${loi.length} lỗi`);
}

process.exitCode = loi.length ? 1 : 0;
