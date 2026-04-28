import { Request, Response, NextFunction } from "express";
import { sendSuccess } from "../../lib/response.js";
import { getDashboardStats } from "./dashboard.service.js";

export async function getStats(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await getDashboardStats(req.user!.id);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}
