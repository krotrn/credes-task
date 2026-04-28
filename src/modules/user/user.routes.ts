import { Router } from "express";
import { authMiddleware } from "../../middleware/auth.middleware";
import { validateBody } from "../../middleware/validate.middleware";
import {
  addSocialAccountSchema,
  aiKeysSchema,
  updateProfileSchema,
} from "./user.schemas";
import {
  addSocialAccount,
  deleteSocialAccount,
  getProfile,
  listSocialAccounts,
  updateProfile,
  upsertAiKeys,
} from "./user.controller";

export const userRoutes = Router();

userRoutes.use(authMiddleware);

userRoutes.put("/profile", validateBody(updateProfileSchema), updateProfile);
userRoutes.get("/profile", getProfile);
userRoutes.post(
  "/social-accounts",
  validateBody(addSocialAccountSchema),
  addSocialAccount,
);
userRoutes.get("/social-accounts", listSocialAccounts);
userRoutes.delete("/social-accounts/:id", deleteSocialAccount);
userRoutes.put("/ai-keys", validateBody(aiKeysSchema), upsertAiKeys);
