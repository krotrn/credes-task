import express from "express";
import cors from "cors";
import helmet from "helmet";

import { errorMiddleware } from "./middleware/error.middleware.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { userRoutes } from "./modules/user/user.routes.js";
import { contentRoutes } from "./modules/content/content.routes.js";
import { postsRoutes } from "./modules/posts/posts.routes.js";
import { botRoutes } from "./modules/bot/bot.routes.js";
import { dashboardRoutes } from "./modules/dashboard/dashboard.routes.js";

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
