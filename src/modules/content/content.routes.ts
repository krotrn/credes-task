import { Router } from "express";
import { authMiddleware } from "../../middleware/auth.middleware.js";
import { validateBody } from "../../middleware/validate.middleware.js";
import { generateSchema } from "./content.schemas.js";
import { generateContent } from "./content.controller.js";

export const contentRoutes = Router();

contentRoutes.post(
  "/generate",
  authMiddleware,
  validateBody(generateSchema),
  generateContent,
);
