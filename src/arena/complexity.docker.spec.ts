/**
 * Máy đo Big O trên sandbox Docker THẬT (bỏ qua khi không có Docker / image, hoặc thiếu ARENA_DOCKER_TESTS=1):
 * cùng một đề, lời giải tốt và kém phải ra đúng lớp độ phức tạp.
 */
import { execFileSync } from 'child_process';
import { ArenaGraderService } from './arena-grader.service';
import { DEFAULT_SANDBOX_IMAGE } from './grader/docker-sandbox';
import { DockerTransport } from './grader/transports';
import { getProblem } from './problems';

// pe-usth: CHỈ chạy khi ARENA_DOCKER_TESTS=1. Mặc định của PE-3d là chạy-nếu-có-Docker, và một lượt
// `npx jest` trên máy dev có Docker đã tự dựng container ấm pe-3d-arena-sandbox (30/11/2026) — repo này
// chấm ở arena-runner trên Azure (ARENA_GRADER_SANDBOX=remote), không dùng Docker cục bộ.
let dockerOk = process.env.ARENA_DOCKER_TESTS === '1';
if (dockerOk) {
  try {
    execFileSync('docker', ['image', 'inspect', DEFAULT_SANDBOX_IMAGE], {
      stdio: 'ignore',
      timeout: 10_000,
    });
  } catch {
    dockerOk = false;
  }
}
const maybe = dockerOk ? describe : describe.skip;
jest.setTimeout(180_000);
const L = (...a: string[]) => a.join('\n') + '\n';

maybe('máy đo Big O (Docker thật)', () => {
  const t = new DockerTransport({ reuse: true, poolSize: 2 });
  const g = new ArenaGraderService(t);
  afterAll(() => t.close());
  const measure = async (id: string, code: string) => {
    const p = getProblem(id)!;
    const r = await g.grade(code, p);
    if (!r.probeEligible) return undefined;
    const est = await g.measure(code, p);
    return est && est !== 'skipped' ? est : undefined;
  };

  it.each([
    [
      'pair-sum-indices',
      'bảng băm',
      'O(n)|O(n) / O(n log n)',
      L(
        'def solve(nums, target):',
        '    seen = {}',
        '    for j, x in enumerate(nums):',
        '        if target - x in seen:',
        '            return [seen[target - x], j]',
        '        seen.setdefault(x, j)',
        '    return []',
      ),
    ],
    [
      'pair-sum-indices',
      'hai vòng lặp (trượt test lớn vì quá giờ vẫn được đo)',
      'O(n²)',
      L(
        'def solve(nums, target):',
        '    for j in range(len(nums)):',
        '        for i in range(j):',
        '            if nums[i] + nums[j] == target:',
        '                return [i, j]',
        '    return []',
      ),
    ],
    [
      'first-sorted-index',
      'duyệt tuần tự',
      'O(n)|O(n) / O(n log n)',
      L(
        'def solve(nums, target):',
        '    for i, x in enumerate(nums):',
        '        if x == target:',
        '            return i',
        '    return -1',
      ),
    ],
    [
      'merge-intervals',
      'sắp xếp rồi gộp',
      'O(n log n)|O(n) / O(n log n)',
      L(
        'def solve(intervals):',
        '    out = []',
        '    for s, e in sorted(intervals):',
        '        if out and s <= out[-1][1]:',
        '            out[-1][1] = max(out[-1][1], e)',
        '        else:',
        '            out.append([s, e])',
        '    return out',
      ),
    ],
    [
      'grid-paths-with-walls',
      'đệ quy thuần',
      'O(2ⁿ) hoặc tệ hơn',
      L(
        'def solve(grid):',
        '    h, w = len(grid), len(grid[0])',
        '    def go(r, c):',
        '        if r >= h or c >= w or grid[r][c]:',
        '            return 0',
        '        if r == h - 1 and c == w - 1:',
        '            return 1',
        '        return go(r + 1, c) + go(r, c + 1)',
        '    return go(0, 0)',
      ),
    ],
  ])('%s · %s → %s', async (id, _name, expected, code) => {
    // 'a|b': chấp nhận a hoặc b — O(n) và O(n log n) chồng nhau ở n ≤ 32 000 (xem complexity.ts).
    // Đo thời gian thật: khi cả bộ test chạy song song (Jest nhiều worker) CPU bị tranh làm lệch số đo,
    // nên đo lại tối đa 3 lần — một lần bị chen ngang không phải lỗi của bộ đo.
    const ok = expected.split('|');
    let label: string | undefined;
    for (let attempt = 0; attempt < 3 && !ok.includes(label ?? ''); attempt++) {
      label = (await measure(id, code))?.time?.label;
    }
    expect(ok).toContain(label);
  });

  it('bài trả SAI thì không đo', async () => {
    expect(
      await measure('sum-of-evens', L('def solve(nums):', '    return 1')),
    ).toBeUndefined();
  });
});
