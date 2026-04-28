import { Worker } from "bullmq";
import { env } from "../../config/env.js";
import { runPublishJob } from "../worker-helpers.js";
import { publishInstagram } from "../../modules/publishers/publishers.js";

const connection = { url: env.REDIS_URL };

export const instagramWorker = new Worker(
  "publish-instagram",
  async (job) => {
    await runPublishJob(job, async () => {
      await publishInstagram(job.data.userId, job.data.content);
    });
  },
  {
    connection,
    settings: {
      backoffStrategy: (attemptsMade: number) => {
        const delays = [1000, 5000, 25000];
        return delays[Math.min(attemptsMade - 1, delays.length - 1)] ?? 25000;
      },
    },
  },
);
