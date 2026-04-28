import { Bot } from "grammy";
import { env } from "../../config/env";
import { registerBotHandlers } from "./bot.handler";

let bot: Bot | null = null;

export function getBot() {
  if (!bot) {
    bot = new Bot(env.TELEGRAM_BOT_TOKEN);
    registerBotHandlers(bot);
  }
  return bot;
}
