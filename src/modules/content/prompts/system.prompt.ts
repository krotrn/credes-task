import { platformRules } from "./platform.rules.js";

export function buildSystemPrompt() {
  return (
    `You are a platform-aware social content generator.\n` +
    `Output ONLY valid JSON with the exact schema requested. No markdown.\n` +
    `Enforce the platform constraints strictly.\n` +
    `Twitter: ${platformRules.twitter}\n` +
    `LinkedIn: ${platformRules.linkedin}\n` +
    `Instagram: ${platformRules.instagram}\n` +
    `Threads: ${platformRules.threads}`
  );
}
