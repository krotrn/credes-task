import { Request, Response, NextFunction } from "express";
import { sendSuccess } from "../../lib/response";
import { getDashboardStats } from "./dashboard.service";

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
