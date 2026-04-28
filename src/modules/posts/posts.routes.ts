import { Router } from "express";
import { authMiddleware } from "../../middleware/auth.middleware";
import { validateBody } from "../../middleware/validate.middleware";
import {
  cancelPost,
  getPost,
  listPosts,
  publishPost,
  retryPost,
  schedulePost,
} from "./posts.controller";
import { publishSchema, scheduleSchema } from "./posts.schemas";

export const postsRoutes = Router();

postsRoutes.use(authMiddleware);

postsRoutes.post("/publish", validateBody(publishSchema), publishPost);
postsRoutes.post("/schedule", validateBody(scheduleSchema), schedulePost);
postsRoutes.get("/", listPosts);
postsRoutes.get("/:id", getPost);
postsRoutes.post("/:id/retry", retryPost);
postsRoutes.delete("/:id", cancelPost);
