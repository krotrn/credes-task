import bcrypt from "bcryptjs";
import { prisma } from "../../config/prisma.js";
import { ApiError } from "../../lib/errors.js";
import { randomToken } from "../../lib/crypto.js";
import { signAccessToken } from "../../lib/jwt.js";
import { env } from "../../config/env.js";
import { redis } from "../../config/redis.js";

function addDays(days: number) {
  const now = new Date();
  now.setDate(now.getDate() + days);
  return now;
}

async function createRefreshToken(userId: string) {
  const raw = randomToken(32);
  const tokenHash = await bcrypt.hash(raw, 12);
  const record = await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt: addDays(env.JWT_REFRESH_EXPIRES_DAYS),
    },
  });

  return `${record.id}.${raw}`;
}

export async function registerUser(input: {
  email: string;
  password: string;
  name: string;
}) {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
  });
  if (existing) {
    throw new ApiError(409, "EMAIL_EXISTS", "Email already registered");
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      name: input.name,
    },
    select: { id: true, email: true, name: true, createdAt: true },
  });

  return user;
}

export async function loginUser(input: { email: string; password: string }) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) {
    throw new ApiError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw new ApiError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  const accessToken = signAccessToken(user.id);
  const refreshToken = await createRefreshToken(user.id);

  return {
    accessToken,
    refreshToken,
    user: { id: user.id, email: user.email, name: user.name },
  };
}

function parseRefreshToken(token: string) {
  const [id, raw] = token.split(".");
  if (!id || !raw) {
    throw new ApiError(401, "INVALID_REFRESH", "Invalid refresh token format");
  }
  return { id, raw };
}

export async function refreshTokens(refreshToken: string) {
  const { id, raw } = parseRefreshToken(refreshToken);
  const record = await prisma.refreshToken.findUnique({ where: { id } });
  if (!record || record.revoked) {
    throw new ApiError(401, "INVALID_REFRESH", "Refresh token is invalid");
  }
  if (record.expiresAt < new Date()) {
    throw new ApiError(401, "REFRESH_EXPIRED", "Refresh token expired");
  }

  const valid = await bcrypt.compare(raw, record.tokenHash);
  if (!valid) {
    throw new ApiError(401, "INVALID_REFRESH", "Refresh token is invalid");
  }

  await prisma.refreshToken.update({
    where: { id },
    data: { revoked: true },
  });

  const accessToken = signAccessToken(record.userId);
  const newRefreshToken = await createRefreshToken(record.userId);

  return { accessToken, refreshToken: newRefreshToken };
}

export async function logoutUser(refreshToken: string) {
  const { id } = parseRefreshToken(refreshToken);
  await prisma.refreshToken
    .update({
      where: { id },
      data: { revoked: true },
    })
    .catch(() => null);
}

export async function getMeUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      bio: true,
      defaultTone: true,
      defaultLanguage: true,
    },
  });
  if (!user) {
    throw new ApiError(404, "NOT_FOUND", "User not found");
  }
  return user;
}

const TELEGRAM_LINK_TTL_SECONDS = 600;

export async function createTelegramLinkCodeForUser(userId: string) {
  const code = randomToken(6);
  await redis.set(`bot:link:${code}`, userId, "EX", TELEGRAM_LINK_TTL_SECONDS);
  return { code, expires_in: TELEGRAM_LINK_TTL_SECONDS };
}

export async function consumeTelegramLinkCode(code: string) {
  const key = `bot:link:${code}`;
  const userId = await redis.get(key);
  if (!userId) {
    throw new ApiError(404, "INVALID_LINK_CODE", "Link code is invalid");
  }
  await redis.del(key);
  return userId;
}
