import { createHash } from "node:crypto";
import { prisma } from "./prisma.js";

const GLOBAL_USER_KEY = "global"; // used for caches that don't depend on which user is asking

export function hashInput(value) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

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
