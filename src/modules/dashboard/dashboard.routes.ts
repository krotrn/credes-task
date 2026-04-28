import { Router } from "express";
import { authMiddleware } from "../../middleware/auth.middleware";
import { getStats } from "./dashboard.controller";

export const dashboardRoutes = Router();

dashboardRoutes.use(authMiddleware);

dashboardRoutes.get("/stats", getStats);
