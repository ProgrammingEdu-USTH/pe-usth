/**
 * `scripts/thu-pick-main.mjs` dựng sẵn chuỗi commit để đưa từ nhánh theme lên main. Chạy nó trên một kho git tạm và
 * ghim bốn lời hứa: sổ mốc giữ bản của đích; xung đột thật thì bỏ và nêu tên tệp; commit gộp / "moc:" /
 * "[chi-chiem-tinh]" không được tự pick; thư mục làm việc và nhánh đang đứng không đổi.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../../../scripts/thu-pick-main.mjs', import.meta.url));

function dungKho() {
  const nha = mkdtempSync(join(tmpdir(), 'pick-test-'));
  const kho = join(nha, 'kho');
  const cauHinh = join(nha, 'gitconfig');
  writeFileSync(cauHinh, '[user]\n\tname = May\n\temail = may@example.invalid\n[core]\n\tautocrlf = false\n');
  const env = { ...process.env, GIT_CONFIG_GLOBAL: cauHinh, GIT_CONFIG_NOSYSTEM: '1' };
  execFileSync('git', ['init', '-q', '-b', 'main', kho], { env });
  const git = (...a) => execFileSync('git', a, { cwd: kho, env, encoding: 'utf8' }).trim();
  const ghi = (de, tep, tg) => {
    for (const [t, nd] of Object.entries(tep)) writeFileSync(join(kho, t), nd);
    git('add', '-A');
    git('commit', '-q', '-m', de, ...(tg ? ['--author', tg] : []));
    return git('rev-parse', 'HEAD');
  };
  return { nha, kho, env, git, ghi };
}

test('thử pick: nhận commit sạch, giữ sổ mốc của đích, bỏ phần không được lên, không đụng thư mục làm việc', () => {
  const { nha, kho, env, git, ghi } = dungKho();
  try {
    const goc = ghi('goc', { 'AGENTS.md': 'mốc 1\n', 'chung.txt': 'a\n' });
    git('switch', '-q', '-c', 'theme');
    ghi('feat: tron so moc', { 'moi.txt': 'tính năng\n', 'AGENTS.md': 'mốc 99 của nhánh\n' }, 'Ban <ban@example.invalid>');
    ghi('fix: dung chung', { 'chung.txt': 'bản nhánh\n' });
    ghi('moc: chi so', { 'AGENTS.md': 'mốc 100\n' });
    ghi('[chi-chiem-tinh] feat: bat co', { 'co.txt': 'bật\n' });
    git('switch', '-q', 'main');
    ghi('main doi', { 'AGENTS.md': 'mốc 2 của main\n', 'chung.txt': 'bản main\n' });
    git('switch', '-q', 'theme');
    git('merge', '-q', '--no-ff', '-X', 'ours', '-m', 'merge main', 'main');
    const truoc = git('rev-parse', 'HEAD');

    const ra = execFileSync(process.execPath, [SCRIPT, '--goc', 'main', '--tu', goc, '--nhanh', 'pick/thu'], { cwd: kho, env, encoding: 'utf8' });

    const dong = (de) => ra.split('\n').find((l) => l.endsWith(de)) ?? '';
    assert.match(dong('feat: tron so moc'), / sạch /);
    assert.match(dong('fix: dung chung'), /XUNG ĐỘT/);
    assert.match(ra, /↳ chung\.txt/);
    assert.match(dong('moc: chi so'), /bỏ: chỉ số mốc/);
    assert.match(dong('[chi-chiem-tinh] feat: bat co'), /bỏ: chỉ cho nhánh/);
    assert.match(dong('merge main'), /bỏ: commit gộp/);
    assert.match(ra, /1 commit xếp sẵn trên main/);

    assert.equal(git('rev-list', '--count', 'main..pick/thu'), '1');
    assert.equal(git('show', 'pick/thu:moi.txt'), 'tính năng');
    assert.equal(git('show', 'pick/thu:AGENTS.md'), 'mốc 2 của main', 'sổ mốc phải là bản của đích');
    assert.equal(git('show', 'pick/thu:chung.txt'), 'bản main');
    assert.equal(git('ls-tree', '--name-only', 'pick/thu', 'co.txt'), '');
    assert.equal(git('show', '-s', '--format=%an', 'pick/thu'), 'Ban', 'giữ tác giả gốc');
    assert.match(git('show', '-s', '--format=%B', 'pick/thu'), /\(cherry picked from commit [0-9a-f]{40}\)/);

    assert.equal(git('rev-parse', 'HEAD'), truoc);
    assert.equal(git('branch', '--show-current'), 'theme');
    assert.equal(git('status', '--porcelain'), '');

    // Chỉ đích danh thì commit "[chi-chiem-tinh]" vẫn được đưa vào — người gọi đã chọn.
    const chon = execFileSync(process.execPath, [SCRIPT, '--goc', 'main', git('rev-parse', 'theme^1')], { cwd: kho, env, encoding: 'utf8' });
    assert.match(chon, / sạch +\[chi-chiem-tinh\] feat: bat co/);
  } finally {
    rmSync(nha, { recursive: true, force: true });
  }
});
