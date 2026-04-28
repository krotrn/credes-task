import { z } from "zod";

export const generateSchema = z.object({
  idea: z.string().max(500),
  post_type: z.enum([
    "announcement",
    "thread",
    "story",
    "promotional",
    "educational",
    "opinion",
  ]),
  platforms: z
    .array(z.enum(["twitter", "linkedin", "instagram", "threads"]))
    .min(1),
  tone: z.enum([
    "professional",
    "casual",
    "witty",
    "authoritative",
    "friendly",
  ]),
  language: z.string().default("en"),
  model: z.enum(["openai", "anthropic"]),
});
