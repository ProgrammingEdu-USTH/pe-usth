#!/usr/bin/env node
import { fileURLToPath } from 'node:url';

export const DICH = [
  { ten: 'Trang chủ', url: 'https://www.programmingedu.io.vn/', loai: 'trang' },
  { ten: 'API', url: 'https://api.programmingedu.io.vn/health', loai: 'health' },
];

export const DAU = '<!-- giam-sat-production -->';
export const TIEU_DE = 'Production không trả lời (giám sát tự động)';
export const TAC_GIA = 'github-actions[bot]';
export const NGUOI_NHAN = ['PCBoiz'];
const NHAN = ['bug', 'area:ha-tang'];

const ngu = (ms) => new Promise((xong) => setTimeout(xong, ms));

function loiCuaThan(dich, status, than) {
  if (status !== 200) return `HTTP ${status}`;
  if (dich.loai !== 'health') return null;
  let duLieu;
  try {
    duLieu = JSON.parse(than);
  } catch {
    return 'HTTP 200 nhưng nội dung không phải JSON';
  }
  return duLieu?.db === 'up' ? null : 'API sống nhưng không tới được DB';
}

export async function doMotLan(dich, { fetchImpl, now, timeoutMs }) {
  const batDau = now();
  const ms = () => Math.round(now() - batDau);
  try {
    const res = await fetchImpl(dich.url, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { 'user-agent': 'pe-giam-sat/1 (read-only)' },
    });
    const than = await res.text();
    return { ten: dich.ten, ms: ms(), loi: loiCuaThan(dich, res.status, than) };
  } catch (e) {
    const loi =
      e?.name === 'TimeoutError' || e?.name === 'AbortError'
        ? `quá hạn ${timeoutMs / 1000} giây`
        : `không kết nối được (${e?.cause?.code ?? e?.name ?? 'Error'})`;
    return { ten: dich.ten, ms: ms(), loi };
  }
}

export async function kiemProduction(opts = {}) {
  const {
    dich = DICH,
    fetchImpl = globalThis.fetch,
    now = () => performance.now(),
    cho = ngu,
    timeoutMs = 45_000,
    choGiuaHaiLanMs = 60_000,
  } = opts;
  const ctx = { fetchImpl, now, timeoutMs };
  const lan1 = await Promise.all(dich.map((d) => doMotLan(d, ctx)));
  const hong = dich.filter((_, i) => lan1[i].loi);
  if (!hong.length) return { song: true, lan: [lan1] };
  await cho(choGiuaHaiLanMs);
  const lan2 = await Promise.all(hong.map((d) => doMotLan(d, ctx)));
  return { song: lan2.every((k) => !k.loi), lan: [lan1, lan2] };
}

export function bangKetQua(lan) {
  const hang = lan.flatMap((ketQua, i) =>
    ketQua.map((k) => `| ${i + 1} | ${k.ten} | ${k.loi ?? 'trả lời đúng'} | ${k.ms} ms |`),
  );
  return ['| Lượt | Nơi kiểm | Kết quả | Thời gian |', '|---|---|---|---|', ...hang].join('\n');
}

export function thanIssue({ tuLuc, luc, lan }) {
  return [
    DAU,
    `Hỏng từ: ${tuLuc}`,
    `Kiểm gần nhất: ${luc}`,
    '',
    bangKetQua(lan),
    '',
    'Cách xử lý: https://github.com/ProgrammingEdu-USTH/pe-usth/blob/main/docs/PHAT-HANH.md. Issue này tự đóng khi cả hai nơi trả lời lại.',
  ].join('\n');
}

export function docTuLuc(than) {
  return /^Hỏng từ: (\S+)$/m.exec(than ?? '')?.[1] ?? null;
}

export function taoGitHub({ token, repo, fetchImpl = globalThis.fetch }) {
  const goi = async (method, duong, body) => {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}${duong}`, {
      method,
      signal: AbortSignal.timeout(30_000),
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${token}`,
        'user-agent': 'pe-giam-sat/1',
        'x-github-api-version': '2022-11-28',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`GitHub ${method} ${duong} trả HTTP ${res.status}`);
    return res.json();
  };
  return {
    async timIssue() {
      const ds = await goi(
        'GET',
        `/issues?state=open&per_page=100&creator=${encodeURIComponent(TAC_GIA)}`,
      );
      return (
        ds.find(
          (i) => !i.pull_request && i.user?.login === TAC_GIA && i.body?.startsWith(DAU),
        ) ?? null
      );
    },
    mo: (body) => goi('POST', '/issues', { title: TIEU_DE, body, labels: NHAN }),
    gan: (so) => goi('POST', `/issues/${so}/assignees`, { assignees: NGUOI_NHAN }),
    sua: (so, body) => goi('PATCH', `/issues/${so}`, { body }),
    binhLuan: (so, body) => goi('POST', `/issues/${so}/comments`, { body }),
    dong: (so) => goi('PATCH', `/issues/${so}`, { state: 'closed', state_reason: 'completed' }),
  };
}

function soPhut(tuLuc, luc) {
  const ms = Date.parse(luc) - Date.parse(tuLuc);
  return Number.isFinite(ms) && ms >= 0 ? Math.max(1, Math.round(ms / 60_000)) : null;
}

export async function capNhatIssue({ song, lan, luc, github }) {
  const dangMo = await github.timIssue();
  if (song && !dangMo) return 'khong-lam-gi';
  if (song) {
    const phut = soPhut(docTuLuc(dangMo.body), luc);
    const keoDai = phut === null ? '' : ` sau khoảng ${phut} phút`;
    await github.binhLuan(
      dangMo.number,
      `Đã trả lời lại lúc ${luc}${keoDai}.\n\n${bangKetQua(lan)}`,
    );
    await github.dong(dangMo.number);
    return 'dong';
  }
  if (dangMo) {
    const tuLuc = docTuLuc(dangMo.body) ?? luc;
    await github.sua(dangMo.number, thanIssue({ tuLuc, luc, lan }));
    return 'cap-nhat';
  }
  const moi = await github.mo(thanIssue({ tuLuc: luc, luc, lan }));
  await github.gan(moi.number);
  return 'mo';
}

async function main() {
  const { song, lan } = await kiemProduction();
  console.log(bangKetQua(lan));
  const { GITHUB_TOKEN: token, GITHUB_REPOSITORY: repo } = process.env;
  if (!token || !repo) {
    console.log(song ? '\nProduction sống.' : '\nProduction hỏng. Chạy thử nên không mở issue.');
    process.exitCode = song ? 0 : 1;
    return;
  }
  const github = taoGitHub({ token, repo });
  const viec = await capNhatIssue({ song, lan, luc: new Date().toISOString(), github });
  if (!song) console.log('::warning::Production không trả lời hai lượt liên tiếp.');
  console.log(`\nIssue: ${viec}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(`giam-sat: ${e.message}`);
    process.exitCode = 2;
  });
}
