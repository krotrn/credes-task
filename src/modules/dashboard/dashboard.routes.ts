import { Router } from "express";
import { authMiddleware } from "../../middleware/auth.middleware.js";
import { getStats } from "./dashboard.controller.js";

export const dashboardRoutes = Router();

dashboardRoutes.use(authMiddleware);

dashboardRoutes.get("/stats", getStats);
