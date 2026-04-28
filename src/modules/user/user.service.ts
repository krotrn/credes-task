import { prisma } from "../../config/prisma.js";
import { encrypt } from "../../lib/crypto.js";
import { ApiError } from "../../lib/errors.js";

export async function getProfileForUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      bio: true,
      defaultTone: true,
      defaultLanguage: true,
      createdAt: true,
    },
  });
  if (!user) {
    throw new ApiError(404, "NOT_FOUND", "User not found");
  }
  return user;
}

export async function updateProfileForUser(
  userId: string,
  input: Record<string, unknown>,
) {
  return prisma.user.update({
    where: { id: userId },
    data: input as never,
    select: {
      id: true,
      email: true,
      name: true,
      bio: true,
      defaultTone: true,
      defaultLanguage: true,
    },
  });
}

export async function addSocialAccountForUser(
  userId: string,
  input: {
    platform: string;
    accessToken: string;
    refreshToken?: string;
    handle?: string;
  },
) {
  return prisma.socialAccount.upsert({
    where: { userId_platform: { userId, platform: input.platform } },
    update: {
      accessTokenEnc: encrypt(input.accessToken),
      refreshTokenEnc: input.refreshToken ? encrypt(input.refreshToken) : null,
      handle: input.handle,
    },
    create: {
      userId,
      platform: input.platform,
      accessTokenEnc: encrypt(input.accessToken),
      refreshTokenEnc: input.refreshToken ? encrypt(input.refreshToken) : null,
      handle: input.handle,
    },
  });
}

export async function listSocialAccountsForUser(userId: string) {
  return prisma.socialAccount.findMany({
    where: { userId },
    select: { id: true, platform: true, handle: true, connectedAt: true },
  });
}

export async function deleteSocialAccountForUser(userId: string, id: string) {
  const account = await prisma.socialAccount.findUnique({ where: { id } });
  if (!account || account.userId !== userId) {
    throw new ApiError(404, "NOT_FOUND", "Social account not found");
  }
  await prisma.socialAccount.delete({ where: { id } });
}

export async function upsertAiKeysForUser(
  userId: string,
  input: {
    openaiKey?: string;
    anthropicKey?: string;
  },
) {
  return prisma.aiKeys.upsert({
    where: { userId },
    update: {
      openaiKeyEnc: input.openaiKey ? encrypt(input.openaiKey) : undefined,
      anthropicKeyEnc: input.anthropicKey
        ? encrypt(input.anthropicKey)
        : undefined,
    },
    create: {
      userId,
      openaiKeyEnc: input.openaiKey ? encrypt(input.openaiKey) : null,
      anthropicKeyEnc: input.anthropicKey ? encrypt(input.anthropicKey) : null,
    },
  });
}
