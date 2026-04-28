import request from "supertest";
import { app } from "../src/app.js";
import { env } from "../src/config/env.js";
import { getBot } from "../src/modules/bot/bot.js";
import { getSession } from "../src/modules/bot/bot.session.js";

describe("Telegram Bot Flow", () => {
  beforeAll(async () => {
    const bot = getBot();

    bot.api.config.use(async (prev, method, payload, signal) => {
      if (method === "getMe") {
        return {
          ok: true,
          result: {
            id: 123456789,
            is_bot: true,
            first_name: "Test Bot",
            username: "testbot",
          },
        } as any;
      }

      if (method === "getChat") {
        return { ok: true, result: { id: 1, type: "private" } } as any;
      }
      return { ok: true, result: { message_id: 123 } } as any;
    });

    await bot.init();
  });

  it("rejects unauthorized webhook requests", async () => {
    const res = await request(app)
      .post("/api/bot/webhook")
      .send({ update_id: 1 });
    expect(res.status).toBe(401);
  });

  it("handles a conversational flow", async () => {
    const chatId = 999999;

    const startUpdate = {
      update_id: 1,
      message: {
        message_id: 1,
        chat: { id: chatId, type: "private" },
        text: "/start",
        entities: [{ type: "bot_command", offset: 0, length: 6 }],
        date: Math.floor(Date.now() / 1000),
      },
    };

    const res1 = await request(app)
      .post("/api/bot/webhook")
      .set("x-telegram-bot-api-secret-token", env.TELEGRAM_WEBHOOK_SECRET)
      .send(startUpdate);

    if (res1.status !== 200) {
      console.error(res1.body);
    }
    expect(res1.status).toBe(200);

    let session = await getSession(chatId);
    expect(session.state).toBe("PICKING_TYPE");

    // Click 'Announcement'
    const cb1 = {
      update_id: 2,
      callback_query: {
        id: "cq1",
        from: { id: chatId, is_bot: false, first_name: "Test" },
        message: { message_id: 2, chat: { id: chatId, type: "private" } },
        data: "type:announcement",
      }
    };

    await request(app)
      .post("/api/bot/webhook")
      .set("x-telegram-bot-api-secret-token", env.TELEGRAM_WEBHOOK_SECRET)
      .send(cb1);

    session = await getSession(chatId);
    expect(session.state).toBe("PICKING_PLATFORMS");
    expect(session.postType).toBe("announcement");
  });
});
