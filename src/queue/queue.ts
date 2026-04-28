import { Queue } from "bullmq";
import { env } from "../config/env";

const connection = { url: env.REDIS_URL };

export const publishQueues = {
  twitter: new Queue("publish-twitter", { connection }),
  linkedin: new Queue("publish-linkedin", { connection }),
  instagram: new Queue("publish-instagram", { connection }),
  threads: new Queue("publish-threads", { connection }),
};

export type Platform = keyof typeof publishQueues;
export const POSTLY_BACKOFF = "postly-exponential";
