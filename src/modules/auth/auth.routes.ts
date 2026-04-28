import { Router } from "express";
import { validateBody } from "../../middleware/validate.middleware.js";
import {
  loginSchema,
  logoutSchema,
  refreshSchema,
  registerSchema,
} from "./auth.schemas.js";
import {
  createTelegramLinkCode,
  getMe,
  login,
  logout,
  refresh,
  register,
} from "./auth.controller.js";
import { authMiddleware } from "../../middleware/auth.middleware.js";

export const authRoutes = Router();

authRoutes.post("/register", validateBody(registerSchema), register);
authRoutes.post("/login", validateBody(loginSchema), login);
authRoutes.post("/refresh", validateBody(refreshSchema), refresh);
authRoutes.post("/logout", validateBody(logoutSchema), logout);
authRoutes.get("/me", authMiddleware, getMe);
authRoutes.post("/telegram/code", authMiddleware, createTelegramLinkCode);
