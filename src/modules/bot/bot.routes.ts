import { Router } from "express";
import { getBot } from "./bot.js";
import { env } from "../../config/env.js";

export const botRoutes = Router();

botRoutes.post("/webhook", async (req, res) => {
  const secret = req.headers["x-telegram-bot-api-secret-token"];
  if (secret !== env.TELEGRAM_WEBHOOK_SECRET) {
    return res.status(401).json({ ok: false });
  }

  const bot = getBot();
  await bot.handleUpdate(req.body);
  return res.json({ ok: true });
});
