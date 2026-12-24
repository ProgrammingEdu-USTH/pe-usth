import { readdirSync } from 'node:fs';
import { join } from 'node:path';

export function findPendingMigrations(
  inRepo: string[],
  applied: string[],
): string[] {
  const done = new Set(applied);
  return inRepo.filter((n) => !done.has(n)).sort();
}

export function readRepoMigrations(
  dir = join(process.cwd(), 'prisma', 'migrations'),
): string[] | null {
  try {
    return readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);
  } catch {
    return null;
  }
}
