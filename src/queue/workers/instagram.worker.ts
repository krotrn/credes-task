import { Worker } from "bullmq";
import { env } from "../../config/env";
import { prisma } from "../../config/prisma";
import { POSTLY_BACKOFF } from "../queue";
import { updatePostAggregateStatus } from "../utils";

const connection = { url: env.REDIS_URL };

export const instagramWorker = new Worker(
  "publish-instagram",
  async (job) => {
    const { platformPostId } = job.data;

    await prisma.platformPost.update({
      where: { id: platformPostId },
      data: { status: "processing", jobId: job.id?.toString() },
    });

    // TODO: Integrate Instagram API and replace this stub.
    await prisma.platformPost.update({
      where: { id: platformPostId },
      data: { status: "published", publishedAt: new Date() },
    });
    await updatePostAggregateStatus(job.data.postId);
  },
  {
    connection,
    settings: {
      backoffStrategies: {
        [POSTLY_BACKOFF]: (attemptsMade) => {
          const delays = [1000, 5000, 25000];
          return delays[Math.min(attemptsMade - 1, delays.length - 1)] ?? 25000;
        },
      },
    },
  },
);
