import { Request, Response, NextFunction } from "express";
import { sendSuccess } from "../../lib/response.js";
import {
  createTelegramLinkCodeForUser,
  getMeUser,
  loginUser,
  logoutUser,
  refreshTokens,
  registerUser,
} from "./auth.service.js";

export async function register(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = await registerUser(req.body);
    return sendSuccess(res, user, null, 201);
  } catch (err) {
    return next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await loginUser(req.body);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await refreshTokens(req.body.refreshToken);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    await logoutUser(req.body.refreshToken);
    return sendSuccess(res, { revoked: true });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await getMeUser(req.user!.id);
    return sendSuccess(res, user);
  } catch (err) {
    return next(err);
  }
}

export async function createTelegramLinkCode(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await createTelegramLinkCodeForUser(req.user!.id);
    return sendSuccess(res, data, null, 201);
  } catch (err) {
    return next(err);
  }
}
