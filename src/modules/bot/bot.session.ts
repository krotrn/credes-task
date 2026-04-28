import { redis } from "../../config/redis.js";

export type BotState =
  | "IDLE"
  | "PICKING_TYPE"
  | "PICKING_PLATFORMS"
  | "PICKING_TONE"
  | "PICKING_MODEL"
  | "ENTERING_IDEA"
  | "CONFIRMING";

export interface BotSession {
  state: BotState;
  userId: string | null;
  postType: string | null;
  platforms: string[];
  tone: string | null;
  model: "openai" | "anthropic" | null;
  idea: string | null;
  language: string;
  generatedContent: Record<
    string,
    { content: string; hashtags?: string[] }
  > | null;
}

const SESSION_TTL_SECONDS = 1800;

function defaultSession(): BotSession {
  return {
    state: "IDLE",
    userId: null,
    postType: null,
    platforms: [],
    tone: null,
    model: null,
    idea: null,
    language: "en",
    generatedContent: null,
  };
}

export async function getSession(chatId: number) {
  const raw = await redis.get(`bot:session:${chatId}`);
  if (!raw) {
    return defaultSession();
  }
  return JSON.parse(raw) as BotSession;
}

export async function saveSession(chatId: number, session: BotSession) {
  await redis.set(
    `bot:session:${chatId}`,
    JSON.stringify(session),
    "EX",
    SESSION_TTL_SECONDS,
  );
}

export async function clearSession(chatId: number) {
  await redis.del(`bot:session:${chatId}`);
}
