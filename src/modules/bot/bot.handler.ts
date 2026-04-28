import { Bot, InlineKeyboard } from "grammy";
import { getSession, saveSession, clearSession } from "./bot.session.js";
import { generate } from "../content/content.service.js";
import { publishNow } from "../posts/posts.service.js";
import { prisma } from "../../config/prisma.js";
import { consumeTelegramLinkCode } from "../auth/auth.service.js";

const POST_TYPES = [
  { label: "Announcement", value: "announcement" },
  { label: "Thread", value: "thread" },
  { label: "Story", value: "story" },
  { label: "Promotional", value: "promotional" },
  { label: "Educational", value: "educational" },
  { label: "Opinion", value: "opinion" },
];

const TONES = [
  { label: "Professional", value: "professional" },
  { label: "Casual", value: "casual" },
  { label: "Witty", value: "witty" },
  { label: "Authoritative", value: "authoritative" },
  { label: "Friendly", value: "friendly" },
];

const MODELS = [
  { label: "GPT-4o (OpenAI)", value: "openai" },
  { label: "Claude Sonnet (Anthropic)", value: "anthropic" },
];

const PLATFORMS = [
  { label: "Twitter/X", value: "twitter" },
  { label: "LinkedIn", value: "linkedin" },
  { label: "Instagram", value: "instagram" },
  { label: "Threads", value: "threads" },
];

function typeKeyboard() {
  const keyboard = new InlineKeyboard();
  POST_TYPES.forEach((type) =>
    keyboard.text(type.label, `type:${type.value}`).row(),
  );
  return keyboard;
}

function toneKeyboard() {
  const keyboard = new InlineKeyboard();
  TONES.forEach((tone) =>
    keyboard.text(tone.label, `tone:${tone.value}`).row(),
  );
  return keyboard;
}

function modelKeyboard() {
  const keyboard = new InlineKeyboard();
  MODELS.forEach((model) =>
    keyboard.text(model.label, `model:${model.value}`).row(),
  );
  return keyboard;
}

function platformKeyboard(selected: string[]) {
  const keyboard = new InlineKeyboard();
  PLATFORMS.forEach((platform) => {
    const checked = selected.includes(platform.value) ? "[x]" : "[ ]";
    keyboard
      .text(`${checked} ${platform.label}`, `platform:${platform.value}`)
      .row();
  });
  keyboard.text("Done", "platform:done");
  return keyboard;
}

function previewText(content: Record<string, { content: string }>) {
  const lines = [];
  for (const [platform, value] of Object.entries(content)) {
    lines.push(`${platform.toUpperCase()}:`);
    lines.push(value.content);
    lines.push("");
  }
  return lines.join("\n");
}

async function hydrateSessionUser(chatId: number) {
  const session = await getSession(chatId);
  if (session.userId) {
    return session;
  }
  const user = await prisma.user.findUnique({
    where: { telegramChatId: chatId.toString() },
    select: { id: true },
  });
  if (user) {
    session.userId = user.id;
    await saveSession(chatId, session);
  }
  return session;
}

export function registerBotHandlers(bot: Bot) {
  bot.command(["start", "post"], async (ctx) => {
    const chatId = ctx.chat?.id;
    if (!chatId) return;

    const session = await hydrateSessionUser(chatId);
    session.state = "PICKING_TYPE";
    session.platforms = [];
    session.postType = null;
    session.tone = null;
    session.model = null;
    session.idea = null;
    session.generatedContent = null;

    await saveSession(chatId, session);

    let greeting = "Hey 👋 What type of post is this?";
    if (session.userId) {
      const user = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { name: true },
      });
      if (user?.name) {
        greeting = `Hey ${user.name} 👋 What type of post is this?`;
      }
    }

    await ctx.reply(greeting, {
      reply_markup: typeKeyboard(),
    });
  });

  bot.command("help", async (ctx) => {
    await ctx.reply(
      "Commands: /start, /post, /link, /status, /accounts, /help",
    );
  });

  bot.command("link", async (ctx) => {
    const chatId = ctx.chat?.id;
    if (!chatId) return;
    const text = ctx.message?.text ?? "";
    const code = text.split(" ")[1];
    if (!code) {
      await ctx.reply("Use /link <code> to link your account.");
      return;
    }
    try {
      const userId = await consumeTelegramLinkCode(code.trim());
      await prisma.user.updateMany({
        where: { telegramChatId: chatId.toString() },
        data: { telegramChatId: null },
      });
      await prisma.user.update({
        where: { id: userId },
        data: { telegramChatId: chatId.toString() },
      });
      const session = await getSession(chatId);
      session.userId = userId;
      await saveSession(chatId, session);
      await ctx.reply("Linked successfully. You can now use /post.");
    } catch {
      await ctx.reply("Link code is invalid or expired.");
    }
  });

  bot.command("status", async (ctx) => {
    const chatId = ctx.chat?.id;
    if (!chatId) return;
    const session = await hydrateSessionUser(chatId);
    if (!session.userId) {
      await ctx.reply("Link your account first.");
      return;
    }
    const posts = await prisma.post.findMany({
      where: { userId: session.userId },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { platformPosts: true },
    });

    if (posts.length === 0) {
      await ctx.reply("No posts yet.");
      return;
    }

    const lines = posts.map((post) => {
      const statuses = post.platformPosts
        .map((row) => `${row.platform}:${row.status}`)
        .join(" | ");
      return `${post.id} - ${post.status} - ${statuses}`;
    });
    await ctx.reply(lines.join("\n"));
  });

  bot.command("accounts", async (ctx) => {
    const chatId = ctx.chat?.id;
    if (!chatId) return;
    const session = await hydrateSessionUser(chatId);
    if (!session.userId) {
      await ctx.reply("Link your account first.");
      return;
    }
    const accounts = await prisma.socialAccount.findMany({
      where: { userId: session.userId },
      select: { platform: true, handle: true },
    });
    if (accounts.length === 0) {
      await ctx.reply("No connected social accounts.");
      return;
    }
    await ctx.reply(
      accounts
        .map((a) => `${a.platform} (${a.handle ?? "no handle"})`)
        .join("\n"),
    );
  });

  bot.on("callback_query:data", async (ctx) => {
    const chatId = ctx.chat?.id;
    if (!chatId) return;

    const data = ctx.callbackQuery.data;
    const session = await hydrateSessionUser(chatId);

    if (data.startsWith("type:")) {
      session.postType = data.replace("type:", "");
      session.state = "PICKING_PLATFORMS";
      session.platforms = [];
      await saveSession(chatId, session);
      await ctx.editMessageText("Which platforms should I post to?", {
        reply_markup: platformKeyboard(session.platforms),
      });
      return;
    }

    if (data.startsWith("platform:")) {
      const value = data.replace("platform:", "");
      if (value === "done") {
        if (session.platforms.length === 0) {
          await ctx.answerCallbackQuery({ text: "Pick at least one platform" });
          return;
        }
        session.state = "PICKING_TONE";
        await saveSession(chatId, session);
        await ctx.editMessageText("What tone should the content have?", {
          reply_markup: toneKeyboard(),
        });
        return;
      }

      if (session.platforms.includes(value)) {
        session.platforms = session.platforms.filter((p) => p !== value);
      } else {
        session.platforms.push(value);
      }
      await saveSession(chatId, session);
      await ctx.editMessageReplyMarkup({
        reply_markup: platformKeyboard(session.platforms),
      });
      return;
    }

    if (data.startsWith("tone:")) {
      session.tone = data.replace("tone:", "");
      session.state = "PICKING_MODEL";
      await saveSession(chatId, session);
      await ctx.editMessageText("Which AI model do you want to use?", {
        reply_markup: modelKeyboard(),
      });
      return;
    }

    if (data.startsWith("model:")) {
      session.model = data.replace("model:", "") as "openai" | "anthropic";
      session.state = "ENTERING_IDEA";
      await saveSession(chatId, session);
      await ctx.editMessageText(
        "Tell me the idea or core message (max 500 chars).",
        {
          reply_markup: undefined,
        },
      );
      return;
    }

    if (data.startsWith("confirm:")) {
      const action = data.replace("confirm:", "");
      if (action === "cancel") {
        await clearSession(chatId);
        await ctx.editMessageText("Cancelled.");
        return;
      }
      if (action === "edit") {
        session.state = "ENTERING_IDEA";
        session.idea = null;
        session.generatedContent = null;
        await saveSession(chatId, session);
        await ctx.editMessageText("Send the updated idea (max 500 chars).", {
          reply_markup: undefined,
        });
        return;
      }
      if (action === "post") {
        if (!session.userId) {
          await ctx.editMessageText("Link your account first.");
          return;
        }
        if (!session.generatedContent) {
          await ctx.editMessageText("Nothing to post yet.");
          return;
        }
        const result = await publishNow(session.userId, {
          idea: session.idea,
          post_type: session.postType,
          platforms: session.platforms,
          tone: session.tone,
          language: session.language,
          model: session.model,
          generated_content: session.generatedContent,
        });
        await ctx.editMessageText(`Queued post ${result.postId}`);
        session.state = "IDLE";
        await saveSession(chatId, session);
      }
    }
  });

  bot.on("message:text", async (ctx) => {
    const chatId = ctx.chat?.id;
    if (!chatId) return;
    const session = await hydrateSessionUser(chatId);

    if (session.state !== "ENTERING_IDEA") {
      return;
    }

    if (ctx.message.text.length > 500) {
      await ctx.reply("Idea too long. Keep it under 500 characters.");
      return;
    }

    session.idea = ctx.message.text;
    await saveSession(chatId, session);
    await ctx.reply("Generating content...");

    if (!session.postType || !session.tone || !session.model) {
      await ctx.reply("Session incomplete. Use /post to start over.");
      return;
    }

    const result = await generate(session.userId ?? undefined, {
      idea: session.idea,
      post_type: session.postType,
      platforms: session.platforms,
      tone: session.tone,
      language: session.language,
      model: session.model,
    });

    session.generatedContent = result.generated as Record<
      string,
      { content: string }
    >;
    session.state = "CONFIRMING";
    await saveSession(chatId, session);

    const keyboard = new InlineKeyboard()
      .text("Yes, Post Now", "confirm:post")
      .text("Edit Idea", "confirm:edit")
      .row()
      .text("Cancel", "confirm:cancel");

    await ctx.reply(previewText(result.generated), { reply_markup: keyboard });
  });
}
