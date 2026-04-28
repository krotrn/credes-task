import { Router } from "express";
import { authMiddleware } from "../../middleware/auth.middleware";
import { validateBody } from "../../middleware/validate.middleware";
import { generateSchema } from "./content.schemas";
import { generateContent } from "./content.controller";

export const contentRoutes = Router();

contentRoutes.post(
  "/generate",
  authMiddleware,
  validateBody(generateSchema),
  generateContent,
);
