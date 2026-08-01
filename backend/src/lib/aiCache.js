import { createHash } from "node:crypto";
import { prisma } from "./prisma.js";

const GLOBAL_USER_KEY = "global"; // used for caches that don't depend on which user is asking

export function hashInput(value) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

/**
 * Returns the cached response for (userId, type, cacheKey) if it exists
 * and is younger than maxAgeMs, otherwise null. Because cacheKey is a hash
 * of the actual input data, the cache naturally invalidates itself the
 * moment the underlying data changes (e.g. a newly rated book changes the
 * recommendations hash) — maxAgeMs is just a backstop for freshness when
 * the input happens to stay the same for a while.
 */
export async function getCached(userId, type, cacheKey, maxAgeMs) {
  const row = await prisma.aiCache.findUnique({
    where: { userId_type_cacheKey: { userId, type, cacheKey } },
  });
  if (!row) return null;
  if (Date.now() - row.updatedAt.getTime() > maxAgeMs) return null;
  try {
    return JSON.parse(row.response);
  } catch {
    return null; // corrupted cache row — treat as a miss rather than crash
  }
}

export async function setCached(userId, type, cacheKey, responseValue) {
  const response = JSON.stringify(responseValue);
  await prisma.aiCache.upsert({
    where: { userId_type_cacheKey: { userId, type, cacheKey } },
    update: { response },
    create: { userId, type, cacheKey, response },
  });
}

export function globalCacheUser() {
  return GLOBAL_USER_KEY;
}
