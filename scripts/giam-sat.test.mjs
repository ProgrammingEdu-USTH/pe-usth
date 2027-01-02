import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DAU,
  DICH,
  TAC_GIA,
  capNhatIssue,
  docTuLuc,
  kiemProduction,
  taoGitHub,
  thanIssue,
} from './giam-sat.mjs';

const [TRANG, API] = DICH.map((d) => d.url);
const LUC = '2027-01-02T10:00:00.000Z';
const ok = (than = '<html></html>') => ({ status: 200, text: async () => than });
const apiOk = () => ok('{"status":200,"db":"up"}');

async function kiem(kichBan, them = {}) {
  const goi = [];
  const daCho = [];
  const kq = await kiemProduction({
    timeoutMs: 50,
    cho: async (ms) => daCho.push(ms),
    fetchImpl: async (url, init) => {
      goi.push({ url, init });
      const lanThu = goi.filter((g) => g.url === url).length - 1;
      const buoc = kichBan[url];
      return (Array.isArray(buoc) ? buoc[lanThu] : buoc)(init);
    },
    ...them,
  });
  return { ...kq, goi, daCho };
}

function gitHubGia(issue = null) {
  const viec = [];
  const ghi = (ten) => async (...doi) => {
    viec.push([ten, ...doi]);
    return { number: 77 };
  };
  return {
    viec,
    timIssue: async () => issue,
    mo: ghi('mo'),
    gan: ghi('gan'),
    sua: ghi('sua'),
    binhLuan: ghi('binhLuan'),
    dong: ghi('dong'),
  };
}

const LAN_HONG = [
  [{ ten: 'API', ms: 12, loi: 'HTTP 503' }],
  [{ ten: 'API', ms: 15, loi: 'HTTP 503' }],
];
const LAN_KHOE = [[{ ten: 'API', ms: 9, loi: null }]];

test('cả hai nơi khoẻ: một lượt, không chờ, chỉ hai GET công khai không kèm dữ liệu', async () => {
  const r = await kiem({ [TRANG]: () => ok(), [API]: apiOk });
  assert.equal(r.song, true);
  assert.deepEqual(r.goi.map((g) => g.url).sort(), [API, TRANG].sort());
  assert.deepEqual(r.daCho, []);
  for (const { init } of r.goi) {
    assert.equal(init.method, 'GET');
    assert.equal(init.body, undefined);
    assert.deepEqual(Object.keys(init.headers), ['user-agent']);
  }
});

test('máy chủ vừa ngủ dậy: lượt đầu hỏng, lượt hai đạt thì KHÔNG báo', async () => {
  const r = await kiem({
    [TRANG]: () => ok(),
    [API]: [() => ({ status: 502, text: async () => '' }), apiOk],
  });
  assert.equal(r.song, true);
  assert.deepEqual(r.daCho, [60_000]);
  assert.equal(r.goi.filter((g) => g.url === TRANG).length, 1);
});

test('hỏng hai lượt liên tiếp thì báo, và ghi cả hai lượt', async () => {
  const hong = () => ({ status: 503, text: async () => '' });
  const r = await kiem({ [TRANG]: () => ok(), [API]: [hong, hong] });
  assert.equal(r.song, false);
  assert.equal(r.lan.length, 2);
  assert.equal(r.lan[1][0].loi, 'HTTP 503');
});

test('đứng quá hạn, rớt mạng, DB chết, trả nhầm trang HTML đều là hỏng', async () => {
  const dung = (init) =>
    new Promise((_, reject) => {
      const giu = setTimeout(() => {}, 1000);
      init.signal.addEventListener('abort', () => {
        clearTimeout(giu);
        reject(init.signal.reason);
      });
    });
  const rot = async () => {
    throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } });
  };
  const cac = [
    [dung, /quá hạn/],
    [rot, /ENOTFOUND/],
    [() => ok('{"status":200,"db":"down"}'), /DB/],
    [() => ok('<html>'), /JSON/],
  ];
  for (const [buoc, mau] of cac) {
    const r = await kiem({ [TRANG]: () => ok(), [API]: buoc });
    assert.equal(r.song, false);
    assert.match(r.lan[1][0].loi, mau);
  }
});

test('hỏng mà chưa có issue: mở một cái có thời gian phản hồi rồi gán chủ dự án', async () => {
  const github = gitHubGia();
  assert.equal(await capNhatIssue({ song: false, lan: LAN_HONG, luc: LUC, github }), 'mo');
  assert.deepEqual(github.viec.map((v) => v[0]), ['mo', 'gan']);
  assert.ok(github.viec[0][1].startsWith(DAU));
  assert.match(github.viec[0][1], /15 ms/);
  assert.equal(docTuLuc(github.viec[0][1]), LUC);
  assert.equal(github.viec[1][1], 77);
});

test('còn hỏng: sửa issue đang mở, giữ giờ bắt đầu, không mở thêm và không bình luận', async () => {
  const body = thanIssue({ tuLuc: '2027-01-02T09:00:00.000Z', luc: LUC, lan: LAN_HONG });
  const github = gitHubGia({ number: 5, body });
  assert.equal(await capNhatIssue({ song: false, lan: LAN_HONG, luc: LUC, github }), 'cap-nhat');
  assert.deepEqual(github.viec.map((v) => v.slice(0, 2)), [['sua', 5]]);
  assert.equal(docTuLuc(github.viec[0][2]), '2027-01-02T09:00:00.000Z');
});

test('hồi phục: nói hỏng bao lâu rồi đóng; không có issue thì không làm gì', async () => {
  const body = thanIssue({ tuLuc: '2027-01-02T09:15:00.000Z', luc: LUC, lan: LAN_HONG });
  const github = gitHubGia({ number: 5, body });
  assert.equal(await capNhatIssue({ song: true, lan: LAN_KHOE, luc: LUC, github }), 'dong');
  assert.deepEqual(github.viec.map((v) => v.slice(0, 2)), [['binhLuan', 5], ['dong', 5]]);
  assert.match(github.viec[0][2], /khoảng 45 phút/);
  const im = gitHubGia();
  assert.equal(await capNhatIssue({ song: true, lan: LAN_KHOE, luc: LUC, github: im }), 'khong-lam-gi');
  assert.deepEqual(im.viec, []);
});

test('chỉ nhận issue do chính bot mở: người lạ chép dấu vào issue của họ thì bỏ qua', async () => {
  const cua = (number, login, them = {}) => ({ number, user: { login }, body: `${DAU}\n`, ...them });
  const tim = (ds) =>
    taoGitHub({
      token: 't',
      repo: 'a/b',
      fetchImpl: async () => ({ ok: true, json: async () => ds }),
    }).timIssue();
  assert.equal(await tim([cua(1, 'nguoi-la'), cua(2, TAC_GIA, { pull_request: {} })]), null);
  assert.equal((await tim([cua(1, 'nguoi-la'), cua(3, TAC_GIA)])).number, 3);
});

test('GitHub từ chối thì ném lỗi, không coi như đã báo', async () => {
  const github = taoGitHub({
    token: 't',
    repo: 'a/b',
    fetchImpl: async () => ({ ok: false, status: 403 }),
  });
  await assert.rejects(capNhatIssue({ song: false, lan: LAN_HONG, luc: LUC, github }), /HTTP 403/);
});
