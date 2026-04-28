import { Response } from "express";

export function sendSuccess<T>(
  res: Response,
  data: T,
  meta: unknown = null,
  status = 200,
) {
  return res.status(status).json({ data, meta, error: null });
}

export function sendError(
  res: Response,
  code: string,
  message: string,
  status = 400,
) {
  return res
    .status(status)
    .json({ data: null, meta: null, error: { code, message } });
}
