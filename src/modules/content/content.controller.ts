import { Request, Response, NextFunction } from "express";
import { sendSuccess } from "../../lib/response.js";
import { generate } from "./content.service.js";

export async function generateContent(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await generate(req.user?.id, req.body);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}
