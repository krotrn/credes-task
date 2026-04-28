import { Request, Response, NextFunction } from "express";
import { sendSuccess } from "../../lib/response.js";
import {
  addSocialAccountForUser,
  deleteSocialAccountForUser,
  getProfileForUser,
  listSocialAccountsForUser,
  updateProfileForUser,
  upsertAiKeysForUser,
} from "./user.service.js";

export async function getProfile(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await getProfileForUser(req.user!.id);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function updateProfile(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await updateProfileForUser(req.user!.id, req.body);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function addSocialAccount(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await addSocialAccountForUser(req.user!.id, req.body);
    return sendSuccess(res, data, null, 201);
  } catch (err) {
    return next(err);
  }
}

export async function listSocialAccounts(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await listSocialAccountsForUser(req.user!.id);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function deleteSocialAccount(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    await deleteSocialAccountForUser(req.user!.id, req.params.id as string);
    return sendSuccess(res, { deleted: true });
  } catch (err) {
    return next(err);
  }
}

export async function upsertAiKeys(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await upsertAiKeysForUser(req.user!.id, req.body);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}
