import express from "express";
import cors from "cors";
import helmet from "helmet";

import { errorMiddleware } from "./middleware/error.middleware";
import { authRoutes } from "./modules/auth/auth.routes";
import { userRoutes } from "./modules/user/user.routes";
import { contentRoutes } from "./modules/content/content.routes";
import { postsRoutes } from "./modules/posts/posts.routes";
import { botRoutes } from "./modules/bot/bot.routes";
import { dashboardRoutes } from "./modules/dashboard/dashboard.routes";

export const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/user", userRoutes);
app.use("/api/content", contentRoutes);
app.use("/api/posts", postsRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/bot", botRoutes);

app.use(errorMiddleware);
