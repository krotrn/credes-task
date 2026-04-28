import type { Job } from "bullmq";
import { prisma } from "../config/prisma.js";
import { updatePostAggregateStatus } from "./utils.js";

function formatError(err: unknown) {
  if (err instanceof Error) {
    return err.message;
  }
  return "Unknown error";
}

export async function runPublishJob(job: Job, publish: () => Promise<void>) {
  const { platformPostId, postId } = job.data as {
    platformPostId: string;
    postId: string;
  };

  await prisma.platformPost.update({
    where: { id: platformPostId },
    data: { status: "processing", jobId: job.id?.toString() },
  });

  try {
    await publish();
    await prisma.platformPost.update({
      where: { id: platformPostId },
      data: {
        status: "published",
        publishedAt: new Date(),
        attempts: job.attemptsMade,
        errorMessage: null,
      },
    });
    await updatePostAggregateStatus(postId);
  } catch (err) {
    const attempts = job.attemptsMade + 1;
    const maxAttempts = job.opts.attempts ?? 1;
    const exhausted = attempts >= maxAttempts;

    await prisma.platformPost.update({
      where: { id: platformPostId },
      data: {
        status: exhausted ? "failed" : "queued",
        attempts,
        errorMessage: formatError(err),
      },
    });

    if (exhausted) {
      await updatePostAggregateStatus(postId);
    }

    throw err;
  }
}
