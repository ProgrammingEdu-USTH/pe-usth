export type Difficulty = 'easy' | 'medium';

export interface TestCase {
  args: unknown[];
  expected: unknown;
}

export interface ArenaProblem {
  id: string;
  title: string;
  topic?: string;
  difficulty: Difficulty;
  durationSec: number;
  statement: string;
  signature: string;
  starterCode: string;
  publicTests: TestCase[];
  hiddenTests: TestCase[];
  perTestMs: number;
}

export function buildHidden<A extends unknown[]>(
  argsList: A[],
  reference: (...args: A) => unknown,
): TestCase[] {
  return argsList.map((args) => ({ args, expected: reference(...args) }));
}
