import { reference as fizzbuzzRef } from './fizzbuzz';
import { reference as maxSubRef } from './max-subarray';
import { reference as palindromeRef } from './palindrome';
import { reference as sumEvensRef } from './sum-of-evens';
import { reference as topWordRef } from './top-word';
import * as index from './index';
import { getProblem, PROBLEMS, totalTests } from './index';

const refs: Record<string, (...a: any[]) => unknown> = {
  'sum-of-evens': sumEvensRef,
  fizzbuzz: fizzbuzzRef,
  palindrome: palindromeRef,
  'max-subarray': maxSubRef,
  'top-word': topWordRef,
};

import { spawnSync } from 'child_process';
import { readFileSync } from 'fs';
import { join } from 'path';
import CAN_BAI from './can-bai.json';
import { canBaiCua } from '../bai-da-hoc';

describe('đề Arena', () => {
  it('giữ các đề cũ, id duy nhất, getProblem hoạt động', () => {
    const ids = PROBLEMS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.slice(0, 5)).toEqual([
      'sum-of-evens',
      'fizzbuzz',
      'palindrome',
      'max-subarray',
      'top-word',
    ]);
    expect(getProblem('fizzbuzz')?.title).toBe('FizzBuzz');
    expect(getProblem('nope')).toBeUndefined();
  });

  it('thời lượng, độ khó, số test khớp hợp đồng', () => {
    const expected: Record<string, [string, number, number]> = {
      'sum-of-evens': ['easy', 600, 10],
      fizzbuzz: ['easy', 600, 10],
      palindrome: ['easy', 600, 12],
      'max-subarray': ['medium', 900, 11],
      'top-word': ['medium', 900, 10],
    };
    for (const p of PROBLEMS) {
      const legacy = expected[p.id];
      if (legacy) {
        const [diff, dur, total] = legacy;
        expect(p.difficulty).toBe(diff);
        expect(p.durationSec).toBe(dur);
        expect(totalTests(p)).toBe(total);
      } else {
        expect(p.topic).toBeTruthy();
        expect(p.hiddenTests.length).toBeGreaterThan(0);
      }
      expect(p.publicTests).toHaveLength(3);
      expect(p.perTestMs).toBe(2000);
      expect(p.signature).toMatch(/^def solve\(/);
      expect(p.starterCode).toContain('def solve');
      expect(p.statement.length).toBeGreaterThan(20);
    }
  });

  it.each(Object.keys(refs))(
    'hàm tham chiếu %s khớp mọi test công khai',
    (id) => {
      const p = getProblem(id)!;
      for (const t of p.publicTests) {
        expect(refs[id](...t.args)).toEqual(t.expected);
      }
    },
  );

  it.each(Object.keys(refs))(
    'test ẩn %s: expected sinh từ hàm tham chiếu',
    (id) => {
      const p = getProblem(id)!;
      for (const t of p.hiddenTests) {
        expect(refs[id](...t.args)).toEqual(t.expected);
      }
    },
  );

  it('kho online có ít nhất 24 đề, đề nào cũng biết cần học những bài nào', () => {
    expect(PROBLEMS.length).toBeGreaterThanOrEqual(24);
    expect(Object.keys(CAN_BAI).sort()).toEqual(
      PROBLEMS.map((p) => p.id).sort(),
    );
    for (const can of Object.values(CAN_BAI)) {
      expect(can).toContain('PY16'); // mọi đề đều viết một hàm
      expect(can.every((ma) => /^PY(0[1-9]|1[0-8])$/.test(ma))).toBe(true);
    }
    // Đề trung bình đòi hết phần Python nền, dù lời giải dùng ít bài hơn
    expect(canBaiCua({ id: 'max-subarray', difficulty: 'medium' })).toContain(
      'PY18',
    );
  });

  // Bộ chấm Pyodide không có trên CI, nên cả kho được chạy thêm bằng Python của máy: test ẩn nào sai thì đỏ ở đây.
  it('lời giải bằng kiến thức trong bài đạt mọi test của mọi đề', () => {
    const giai = JSON.parse(
      readFileSync(
        join(__dirname, '../../../scripts/arena/online.json'),
        'utf8',
      ),
    ) as Record<string, string[]>;
    const viec = PROBLEMS.map((p) => ({
      id: p.id,
      code: giai[p.id].join('\n'),
      calls: [...p.publicTests, ...p.hiddenTests].map((t) => t.args),
    }));
    const PY = ['python3', 'py', 'python'].find(
      (c) => spawnSync(c, ['-c', 'pass']).status === 0,
    );
    const r = spawnSync(
      PY!,
      [
        '-I',
        '-c',
        [
          'import sys, json',
          'ra = {}',
          "for v in json.loads(sys.stdin.buffer.read().decode('utf-8')):",
          '    g = {}',
          "    exec(v['code'], g)",
          "    ra[v['id']] = [g['solve'](*a) for a in v['calls']]",
          'print(json.dumps(ra))',
        ].join('\n'),
      ],
      { input: JSON.stringify(viec), encoding: 'utf8', timeout: 60_000 },
    );
    expect(r.stderr).toBe('');
    const ra = JSON.parse(r.stdout) as Record<string, unknown[]>;
    for (const p of PROBLEMS) {
      const dung = [...p.publicTests, ...p.hiddenTests].map((t) => t.expected);
      expect([p.id, ra[p.id]]).toEqual([p.id, dung]);
    }
  });

  it('một vài đáp án ẩn đã biết', () => {
    const exp = (id: string) =>
      getProblem(id)!.hiddenTests.map((t) => t.expected);
    expect(exp('sum-of-evens')).toEqual([12, 2, 0, 2000000, -10, 30, 0]);
    expect(exp('palindrome')).toEqual([
      false,
      true,
      false,
      true,
      true,
      true,
      true,
      true,
      true,
    ]);
    expect(exp('top-word')).toEqual([
      'a',
      'x',
      'dog',
      'three',
      'out',
      'hi',
      'alpha',
    ]);
    expect(exp('max-subarray').slice(0, 7)).toEqual([-1, -2, 0, 4, 17, -1, 21]);
    expect(getProblem('max-subarray')!.hiddenTests[7].args[0]).toHaveLength(
      5000,
    );
  });

  it('index không export hàm tham chiếu', () => {
    expect(Object.keys(index)).not.toContain('reference');
  });
});
