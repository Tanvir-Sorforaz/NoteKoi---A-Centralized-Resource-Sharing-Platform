import { createHash, randomBytes, randomUUID } from "node:crypto";
import { AppError } from "../utils/AppError.js";
import { ensureRedis, redis } from "./redis.js";

export const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;

const TOKEN_PREFIX = "auth:refresh:";
const USED_PREFIX = "auth:refresh_used:";
const FAMILY_TOKENS_PREFIX = "auth:family_tokens:";
const USER_FAMILIES_PREFIX = "auth:user_families:";

interface StoredRefreshRecord {
  userId: string;
  familyId: string;
  expiresAt: number;
}

const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");

const refreshUnavailable = (error: unknown): AppError => {
  const detail = error instanceof Error ? error.message : String(error);
  console.error(`[refreshToken] redis unavailable: ${detail}`);
  return new AppError(503, "Session store is temporarily unavailable", "DEPENDENCY_UNAVAILABLE");
};

export const revokeRefreshFamily = async (familyId: string): Promise<void> => {
  try {
    await ensureRedis();
    const familyKey = `${FAMILY_TOKENS_PREFIX}${familyId}`;
    const hashes = await redis.smembers(familyKey);

    if (hashes.length > 0) {
      const keysToDelete = hashes.flatMap((h) => [`${TOKEN_PREFIX}${h}`, `${USED_PREFIX}${h}`]);
      await redis.del(...keysToDelete);
    }

    await redis.del(familyKey);
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw refreshUnavailable(error);
  }
};

export const revokeAllUserRefreshTokens = async (userId: string): Promise<void> => {
  try {
    await ensureRedis();
    const userKey = `${USER_FAMILIES_PREFIX}${userId}`;
    const familyIds = await redis.smembers(userKey);

    for (const familyId of familyIds) {
      await revokeRefreshFamily(familyId);
    }

    await redis.del(userKey);
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw refreshUnavailable(error);
  }
};

export const issueRefreshToken = async (
  userId: string,
  existingFamilyId?: string,
): Promise<{ refreshToken: string; familyId: string }> => {
  const refreshToken = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(refreshToken);
  const familyId = existingFamilyId ?? randomUUID();
  const expiresAt = Math.floor(Date.now() / 1000) + REFRESH_TOKEN_TTL_SECONDS;
  const payload: StoredRefreshRecord = { userId, familyId, expiresAt };

  try {
    await ensureRedis();
    await redis
      .multi()
      .set(`${TOKEN_PREFIX}${tokenHash}`, JSON.stringify(payload), "EX", REFRESH_TOKEN_TTL_SECONDS)
      .sadd(`${FAMILY_TOKENS_PREFIX}${familyId}`, tokenHash)
      .expire(`${FAMILY_TOKENS_PREFIX}${familyId}`, REFRESH_TOKEN_TTL_SECONDS)
      .sadd(`${USER_FAMILIES_PREFIX}${userId}`, familyId)
      .expire(`${USER_FAMILIES_PREFIX}${userId}`, REFRESH_TOKEN_TTL_SECONDS)
      .exec();
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw refreshUnavailable(error);
  }

  return { refreshToken, familyId };
};

export const consumeRefreshToken = async (token: string): Promise<{ userId: string; familyId: string }> => {
  const tokenHash = hashToken(token);

  try {
    await ensureRedis();

    const reusedFamilyId = await redis.get(`${USED_PREFIX}${tokenHash}`);
    if (reusedFamilyId) {
      await revokeRefreshFamily(reusedFamilyId);
      throw AppError.unauthorized("Your session has been revoked", "TOKEN_REVOKED");
    }

    const raw = await redis.get(`${TOKEN_PREFIX}${tokenHash}`);
    if (!raw) {
      throw AppError.unauthorized("Refresh token is invalid or has expired", "INVALID_TOKEN");
    }

    const record = JSON.parse(raw) as StoredRefreshRecord;
    const remainingTtl = Math.max(record.expiresAt - Math.floor(Date.now() / 1000), 60);

    await redis
      .multi()
      .del(`${TOKEN_PREFIX}${tokenHash}`)
      .set(`${USED_PREFIX}${tokenHash}`, record.familyId, "EX", remainingTtl)
      .exec();

    return { userId: record.userId, familyId: record.familyId };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw refreshUnavailable(error);
  }
};

export const revokeRefreshToken = async (token: string): Promise<void> => {
  const tokenHash = hashToken(token);

  try {
    await ensureRedis();
    const raw = await redis.get(`${TOKEN_PREFIX}${tokenHash}`);
    if (raw) {
      const record = JSON.parse(raw) as StoredRefreshRecord;
      await revokeRefreshFamily(record.familyId);
      return;
    }

    const usedFamilyId = await redis.get(`${USED_PREFIX}${tokenHash}`);
    if (usedFamilyId) {
      await revokeRefreshFamily(usedFamilyId);
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw refreshUnavailable(error);
  }
};
