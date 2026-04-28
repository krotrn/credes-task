import { z } from "zod";

const contentSchema = z.object({
  content: z.string(),
  hashtags: z.array(z.string()).optional(),
});

export const publishSchema = z.object({
  idea: z.string().max(500),
  post_type: z.string(),
  platforms: z
    .array(z.enum(["twitter", "linkedin", "instagram", "threads"]))
    .min(1),
  tone: z.string(),
  language: z.string().default("en"),
  model: z.string(),
  generated_content: z.record(z.string(), contentSchema),
});

export const scheduleSchema = publishSchema.extend({
  publish_at: z.iso.datetime(),
});
