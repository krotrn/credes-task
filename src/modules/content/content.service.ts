import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";
import { decrypt } from "../../lib/crypto.js";
import { ApiError } from "../../lib/errors.js";
import { buildSystemPrompt } from "./prompts/system.prompt.js";

interface GenerateInput {
  idea: string;
  post_type: string;
  platforms: string[];
  tone: string;
  language: string;
  model: "openai" | "anthropic";
}

function buildUserPrompt(input: GenerateInput) {
  return (
    `Generate social media content for the following idea: ${input.idea}\n` +
    `Post type: ${input.post_type}\n` +
    `Platforms: ${input.platforms.join(", ")}\n` +
    `Tone: ${input.tone}\n` +
    `LinkedIn tone must always be professional.\n` +
    `Language: ${input.language}\n` +
    `Return JSON only with keys for each platform.`
  );
}

function parseJson(raw: string) {
  try {
    return JSON.parse(raw);
  } catch {
    throw new ApiError(
      500,
      "AI_PARSE_ERROR",
      "Model did not return valid JSON",
    );
  }
}

function ensureTwitter(content: string, hashtags: string[] | undefined) {
  if (content.length > 280) {
    throw new ApiError(
      400,
      "TWITTER_TOO_LONG",
      "Twitter content exceeds 280 chars",
    );
  }
  if (!hashtags || hashtags.length < 2 || hashtags.length > 3) {
    throw new ApiError(
      400,
      "TWITTER_HASHTAGS",
      "Twitter must have 2-3 hashtags",
    );
  }
}

function ensureLinkedIn(content: string, hashtags: string[] | undefined) {
  if (content.length < 800 || content.length > 1300) {
    throw new ApiError(
      400,
      "LINKEDIN_LENGTH",
      "LinkedIn content must be 800-1300 chars",
    );
  }
  if (!hashtags || hashtags.length < 3 || hashtags.length > 5) {
    throw new ApiError(
      400,
      "LINKEDIN_HASHTAGS",
      "LinkedIn must have 3-5 hashtags",
    );
  }
}

function ensureInstagram(hashtags: string[] | undefined) {
  if (!hashtags || hashtags.length < 10 || hashtags.length > 15) {
    throw new ApiError(
      400,
      "INSTAGRAM_HASHTAGS",
      "Instagram must have 10-15 hashtags",
    );
  }
}

function ensureThreads(content: string) {
  if (content.length > 500) {
    throw new ApiError(
      400,
      "THREADS_TOO_LONG",
      "Threads content exceeds 500 chars",
    );
  }
}

function normalizeGenerated(
  raw: Record<string, { content: string; hashtags?: string[] }>,
) {
  const generated: Record<
    string,
    { content: string; char_count?: number; hashtags?: string[] }
  > = {};

  for (const [platform, value] of Object.entries(raw)) {
    const content = value.content ?? "";
    const hashtags = value.hashtags;

    if (platform === "twitter") {
      ensureTwitter(content, hashtags);
    }
    if (platform === "linkedin") {
      ensureLinkedIn(content, hashtags);
    }
    if (platform === "instagram") {
      ensureInstagram(hashtags);
    }
    if (platform === "threads") {
      ensureThreads(content);
    }

    generated[platform] = {
      content,
      hashtags,
      char_count: content.length,
    };
  }

  return generated;
}

async function resolveApiKeys(userId?: string) {
  if (!userId) {
    return { openai: env.OPENAI_API_KEY, anthropic: env.ANTHROPIC_API_KEY };
  }
  const keys = await prisma.aiKeys.findUnique({ where: { userId } });
  return {
    openai: keys?.openaiKeyEnc
      ? decrypt(keys.openaiKeyEnc)
      : env.OPENAI_API_KEY,
    anthropic: keys?.anthropicKeyEnc
      ? decrypt(keys.anthropicKeyEnc)
      : env.ANTHROPIC_API_KEY,
  };
}

export async function generate(
  userId: string | undefined,
  input: GenerateInput,
) {
  const system = buildSystemPrompt();
  const userPrompt = buildUserPrompt(input);
  const keys = await resolveApiKeys(userId);

  if (input.model === "openai") {
    if (!keys.openai) {
      throw new ApiError(
        400,
        "MISSING_OPENAI_KEY",
        "OpenAI API key not configured",
      );
    }
    const client = new OpenAI({ apiKey: keys.openai });
    const response = await client.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: system },
        { role: "user", content: userPrompt },
      ],
    });
    const content = response.choices[0]?.message?.content || "";
    const parsed = parseJson(content);
    const generated = normalizeGenerated(parsed);
    return {
      generated,
      model_used: "gpt-4o",
      tokens_used: response.usage?.total_tokens ?? 0,
    };
  }

  if (!keys.anthropic) {
    throw new ApiError(
      400,
      "MISSING_ANTHROPIC_KEY",
      "Anthropic API key not configured",
    );
  }
  const client = new Anthropic({ apiKey: keys.anthropic });
  const response = await client.messages.create({
    model: "claude-3-5-sonnet-20240620",
    system,
    max_tokens: 1400,
    messages: [{ role: "user", content: userPrompt }],
  });
  const text =
    response.content[0]?.type === "text" ? response.content[0].text : "";
  const parsed = parseJson(text);
  const generated = normalizeGenerated(parsed);
  return {
    generated,
    model_used: "claude-3-5-sonnet-20240620",
    tokens_used: response.usage?.output_tokens ?? 0,
  };
}
