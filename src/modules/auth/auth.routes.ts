import { Router } from "express";
import { validateBody } from "../../middleware/validate.middleware";
import {
  loginSchema,
  logoutSchema,
  refreshSchema,
  registerSchema,
} from "./auth.schemas";
import { getMe, login, logout, refresh, register } from "./auth.controller";
import { authMiddleware } from "../../middleware/auth.middleware";

export const authRoutes = Router();

authRoutes.post("/register", validateBody(registerSchema), register);
authRoutes.post("/login", validateBody(loginSchema), login);
authRoutes.post("/refresh", validateBody(refreshSchema), refresh);
authRoutes.post("/logout", validateBody(logoutSchema), logout);
authRoutes.get("/me", authMiddleware, getMe);
