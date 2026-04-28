import { prisma } from "../config/prisma.js";
import { POSTLY_BACKOFF, publishQueues, Platform } from "./queue.js";

export async function dispatchScheduledPosts() {
  const due = await prisma.platformPost.findMany({
    where: {
      status: "queued",
      post: {
        publishAt: { lte: new Date() },
      },
    },
    include: { post: true },
  });

  await Promise.all(
    due.map(async (row) => {
      const platform = row.platform as Platform;
      await publishQueues[platform].add(
        "publish",
        {
          postId: row.postId,
          platformPostId: row.id,
          userId: row.post.userId,
          platform: row.platform,
          content: row.content,
        },
        { attempts: 3, backoff: { type: POSTLY_BACKOFF } },
      );
    }),
  );
}
