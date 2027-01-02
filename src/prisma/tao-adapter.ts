import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaPg } from '@prisma/adapter-pg';

const HOST_TREN_MAY = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function laDbTrenMay(connectionString: string): boolean {
  try {
    return HOST_TREN_MAY.has(new URL(connectionString).hostname);
  } catch {
    return false;
  }
}

export function taoAdapter(
  connectionString: string,
  tuyChon: {
    max?: number;
    connectionTimeoutMillis?: number;
    idleTimeoutMillis?: number;
  } = {},
) {
  if (laDbTrenMay(connectionString)) {
    return new PrismaPg({
      connectionString,
      options: '-c TimeZone=UTC',
      ...tuyChon,
    });
  }
  return new PrismaNeon({ connectionString, ...tuyChon });
}
