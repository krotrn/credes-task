import { Router } from "express";
import { authMiddleware } from "../../middleware/auth.middleware.js";
import { validateBody } from "../../middleware/validate.middleware.js";
import {
  cancelPost,
  getPost,
  listPosts,
  publishPost,
  retryPost,
  schedulePost,
} from "./posts.controller.js";
import { publishSchema, scheduleSchema } from "./posts.schemas.js";

export const postsRoutes = Router();

postsRoutes.use(authMiddleware);

postsRoutes.post("/publish", validateBody(publishSchema), publishPost);
postsRoutes.post("/schedule", validateBody(scheduleSchema), schedulePost);
postsRoutes.get("/", listPosts);
postsRoutes.get("/:id", getPost);
postsRoutes.post("/:id/retry", retryPost);
postsRoutes.delete("/:id", cancelPost);
