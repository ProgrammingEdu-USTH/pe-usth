import type {
  LessonContractCall,
  LessonFile,
  LessonTest,
  StudioPackage,
} from '@/lib/studio-lesson';

export type TestResult = { name: string; passed: boolean; detail: string };

export type RunResult = {
  tests: TestResult[];
  output: string;
  error?: string;
  notes?: string[];
  figures?: string[];
  duration: number;
  version: string;
};

export type RunRequest = {
  code: string;
  tests: LessonTest[];
  forbid: string[];
  files: LessonFile[];
  dataFiles?: string[];
  stdin?: string[];
  packages?: StudioPackage[];
  contract?: LessonContractCall;
};

export type RunLimits = {
  readyMs: number;
  execMs: number;
};

export const DEFAULT_LIMITS: RunLimits = { readyMs: 60000, execMs: 5000 };

export interface Runner {
  prewarm(packages?: StudioPackage[]): void;
  run(request: RunRequest, onStatus?: (status: string) => void): Promise<RunResult | null>;
  cancel(): void;
  dispose(): void;
}
