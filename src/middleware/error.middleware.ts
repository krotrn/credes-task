import { NextFunction, Request, Response } from "express";
import { ApiError } from "../lib/errors.js";

export function errorMiddleware(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({
      data: null,
      meta: null,
      error: { code: err.code, message: err.message },
    });
  }
  return res.status(500).json({
    data: null,
    meta: null,
    error: { code: "INTERNAL_SERVER_ERROR", message: "Something went wrong" },
  });
}
