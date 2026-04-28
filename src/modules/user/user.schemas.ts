import { z } from "zod";

export const updateProfileSchema = z.object({
  name: z.string().min(1).optional(),
  bio: z.string().max(280).optional(),
  defaultTone: z.string().optional(),
  defaultLanguage: z.string().optional(),
});

export const addSocialAccountSchema = z.object({
  platform: z.enum(["twitter", "linkedin", "instagram", "threads"]),
  accessToken: z.string().min(10),
  refreshToken: z.string().min(10).optional(),
  handle: z.string().optional(),
});

export const aiKeysSchema = z.object({
  openaiKey: z.string().min(10).optional(),
  anthropicKey: z.string().min(10).optional(),
});
