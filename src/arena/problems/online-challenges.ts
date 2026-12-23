import { buildHidden, type ArenaProblem, type TestCase } from './types';

export function challenge(
  id: string,
  title: string,
  topic: string,
  signature: string,
  statement: string,
  publicTests: TestCase[],
  hiddenTests: TestCase[],
  difficulty: ArenaProblem['difficulty'] = 'medium',
): ArenaProblem {
  return {
    id,
    title,
    topic,
    signature,
    statement,
    difficulty,
    publicTests,
    hiddenTests,
    starterCode: signature + '\n    pass\n',
    durationSec: difficulty === 'easy' ? 600 : 900,
    perTestMs: 2000,
  };
}

const pairs = (nums: number[], target: number): number[] => {
  const seen = new Map<number, number>();
  for (let i = 0; i < nums.length; i++) {
    const j = seen.get(target - nums[i]);
    if (j !== undefined) return [j, i];
    if (!seen.has(nums[i])) seen.set(nums[i], i);
  }
  return [];
};

const balanced = (text: string): boolean => {
  const stack: string[] = [];
  const end: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
  for (const ch of text) {
    if (end[ch]) stack.push(end[ch]);
    else if (stack.pop() !== ch) return false;
  }
  return stack.length === 0;
};

const merge = (intervals: number[][]): number[][] => {
  const sorted = [...intervals].sort(([a], [b]) => a - b);
  const result: number[][] = [];
  for (const [start, end] of sorted) {
    const last = result.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else result.push([start, end]);
  }
  return result;
};

const firstIndex = (nums: number[], target: number): number => {
  let left = 0;
  let right = nums.length;
  while (left < right) {
    const mid = Math.floor((left + right) / 2);
    if (nums[mid] < target) left = mid + 1;
    else right = mid;
  }
  return nums[left] === target ? left : -1;
};

const longestUnique = (text: string): number => {
  const latest = new Map<string, number>();
  let left = 0;
  let best = 0;
  Array.from(text).forEach((ch, i) => {
    left = Math.max(left, (latest.get(ch) ?? -1) + 1);
    latest.set(ch, i);
    best = Math.max(best, i - left + 1);
  });
  return best;
};

const paths = (grid: number[][]): number => {
  const dp = Array<number>(grid[0].length).fill(0);
  dp[0] = 1;
  for (const row of grid) {
    row.forEach((blocked, i) => {
      if (blocked) dp[i] = 0;
      else if (i > 0) dp[i] += dp[i - 1];
    });
  }
  return dp.at(-1)!;
};

export const onlineChallenges: ArenaProblem[] = [
  challenge(
    'pair-sum-indices',
    'Tìm cặp có tổng cho trước',
    'Bảng băm',
    'def solve(nums, target):',
    'Trả về [i, j] với i < j và nums[i] + nums[j] = target. Chỉ số tính từ 0. Nếu nhiều cặp thỏa mãn, chọn j nhỏ nhất rồi i nhỏ nhất. Nếu không có cặp, trả [].',
    buildHidden(
      [
        [[2, 7, 11, 15], 9],
        [[3, 3], 6],
        [[1, 2, 3], 8],
      ],
      pairs,
    ),
    buildHidden(
      [
        [[], 0],
        [[0, 0, 0], 0],
        [[1, 2, 3, 4], 5],
        [[-4, 7, -3, 1], -7],
        [[1, 1, 9], 10],
        [Array.from({ length: 6000 }, (_, i) => i), 11997],
      ],
      pairs,
    ),
    'easy',
  ),
  challenge(
    'balanced-brackets',
    'Ngoặc hợp lệ',
    'Ngăn xếp',
    'def solve(text):',
    'Chuỗi chỉ chứa các ký tự ()[]{}. Trả True nếu các cặp ngoặc đóng đúng loại, đúng thứ tự lồng nhau. Chuỗi rỗng hợp lệ.',
    buildHidden([['([]{})'], ['([)]'], ['']], balanced),
    buildHidden(
      [
        ['{[()]}'],
        ['(('],
        [')('],
        ['(){}[]'],
        ['['.repeat(2500) + ']'.repeat(2500)],
        ['({[}])'],
      ],
      balanced,
    ),
    'easy',
  ),
  challenge(
    'first-sorted-index',
    'Vị trí đầu tiên trong danh sách đã sắp',
    'Tìm kiếm nhị phân',
    'def solve(nums, target):',
    'Danh sách nums đã sắp theo thứ tự không giảm. Trả chỉ số đầu tiên (tính từ 0) có giá trị target, hoặc -1 nếu không tìm thấy. Hãy thử giải bằng tìm kiếm nhị phân.',
    buildHidden(
      [
        [[1, 2, 2, 4], 2],
        [[1, 2], 3],
        [[], 0],
      ],
      firstIndex,
    ),
    buildHidden(
      [
        [[0, 0, 0], 0],
        [[-5, -2, 1], -5],
        [[4], 4],
        [[3], 2],
        [Array.from({ length: 10000 }, (_, i) => Math.floor(i / 2)), 4999],
      ],
      firstIndex,
    ),
  ),
  challenge(
    'merge-intervals',
    'Gộp các đoạn giao nhau',
    'Sắp xếp',
    'def solve(intervals):',
    'Mỗi đoạn là [bắt_đầu, kết_thúc] với bắt đầu ≤ kết thúc. Gộp các đoạn giao nhau hoặc chạm đầu mút, rồi trả về danh sách đoạn đã gộp theo thứ tự bắt đầu tăng dần.',
    buildHidden(
      [
        [
          [
            [1, 3],
            [2, 6],
            [8, 10],
          ],
        ],
        [
          [
            [4, 5],
            [1, 4],
          ],
        ],
        [[]],
      ],
      merge,
    ),
    buildHidden(
      [
        [
          [
            [1, 10],
            [2, 3],
          ],
        ],
        [
          [
            [1, 1],
            [1, 1],
          ],
        ],
        [
          [
            [2, 3],
            [-4, -1],
            [-2, 5],
          ],
        ],
        [
          [
            [5, 7],
            [1, 2],
            [3, 4],
          ],
        ],
        [[...Array.from({ length: 1200 }, (_, i) => [i, i + 1])].reverse()],
      ],
      merge,
    ),
  ),
  challenge(
    'longest-unique-window',
    'Đoạn con dài nhất không lặp ký tự',
    'Cửa sổ trượt',
    'def solve(text):',
    'Trả về độ dài lớn nhất của một đoạn liên tiếp trong text mà mỗi ký tự chỉ xuất hiện một lần. Ký tự hoa và thường khác nhau. Chuỗi rỗng trả về 0.',
    buildHidden([['abcabcbb'], ['pwwkew'], ['']], longestUnique),
    buildHidden(
      [
        ['abba'],
        ['Bb b'],
        ['thiếu dấu'],
        ['aaaa'],
        ['😀🙂😀'],
        ['ab'.repeat(3500) + 'c'],
      ],
      longestUnique,
    ),
  ),
  challenge(
    'grid-paths-with-walls',
    'Đếm đường đi qua lưới có chướng ngại',
    'Quy hoạch động',
    'def solve(grid):',
    'Lưới chữ nhật có ít nhất 1 ô, mỗi chiều tối đa 20. Ô 0 đi được, ô 1 bị chặn. Từ góc trái trên tới góc phải dưới, mỗi bước chỉ đi sang phải hoặc xuống dưới. Trả về số đường đi hợp lệ.',
    buildHidden(
      [
        [
          [
            [0, 0],
            [0, 0],
          ],
        ],
        [
          [
            [0, 0, 0],
            [0, 1, 0],
            [0, 0, 0],
          ],
        ],
        [[[1]]],
      ],
      paths,
    ),
    buildHidden(
      [
        [[[0]]],
        [[[0, 1, 0]]],
        [[[0], [0], [0]]],
        [
          [
            [0, 0],
            [0, 1],
          ],
        ],
        [Array.from({ length: 20 }, () => Array<number>(20).fill(0))],
      ],
      paths,
    ),
  ),
];
