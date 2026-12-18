const DEFAULT_ACCESS_TTL_MS = 15 * 60 * 1000;
const DEFAULT_REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function readPositiveIntMs(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return fallback;
  return value;
}

/** Access JWT + access cookie. Override with JWT_ACCESS_TTL_MS (milliseconds). */
export const ACCESS_TOKEN_TTL_MS = readPositiveIntMs(
  'JWT_ACCESS_TTL_MS',
  DEFAULT_ACCESS_TTL_MS,
);

/** Refresh DB expiry + refresh cookie. Override with JWT_REFRESH_TTL_MS (milliseconds). */
export const REFRESH_TOKEN_TTL_MS = readPositiveIntMs(
  'JWT_REFRESH_TTL_MS',
  DEFAULT_REFRESH_TTL_MS,
);
