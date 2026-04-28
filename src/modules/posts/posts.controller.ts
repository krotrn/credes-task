import { Request, Response, NextFunction } from "express";
import { sendSuccess } from "../../lib/response.js";
import {
  cancelScheduledPost,
  getPostById,
  listPostsForUser,
  publishNow,
  retryFailedPlatforms,
  scheduleForLater,
} from "./posts.service.js";

export async function publishPost(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await publishNow(req.user!.id, req.body);
    return sendSuccess(res, data, null, 202);
  } catch (err) {
    return next(err);
  }
}

export async function schedulePost(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await scheduleForLater(req.user!.id, req.body);
    return sendSuccess(res, data, null, 202);
  } catch (err) {
    return next(err);
  }
}

export async function listPosts(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await listPostsForUser(req.user!.id, req.query);
    return sendSuccess(res, data.items, data.meta);
  } catch (err) {
    return next(err);
  }
}

export async function getPost(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await getPostById(req.user!.id, req.params.id as string);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function retryPost(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await retryFailedPlatforms(req.user!.id, req.params.id as string);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function cancelPost(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    await cancelScheduledPost(req.user!.id, req.params.id as string);
    return sendSuccess(res, { cancelled: true });
  } catch (err) {
    return next(err);
  }
}
