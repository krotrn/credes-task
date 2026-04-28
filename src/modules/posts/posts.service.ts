import { prisma } from "../../config/prisma.js";
import { ApiError } from "../../lib/errors.js";
import { POSTLY_BACKOFF, publishQueues, Platform } from "../../queue/queue.js";

function buildJobOptions() {
  return { attempts: 3, backoff: { type: POSTLY_BACKOFF } };
}

async function enqueuePlatformJob(data: {
  platform: Platform;
  postId: string;
  platformPostId: string;
  userId: string;
  content: string;
  hashtags?: string[];
}) {
  const job = await publishQueues[data.platform].add(
    "publish",
    data,
    buildJobOptions(),
  );
  await prisma.platformPost.update({
    where: { id: data.platformPostId },
    data: { jobId: job.id?.toString() },
  });
}

export async function publishNow(userId: string, input: Record<string, any>) {
  return createPost(userId, input, null, true);
}

export async function scheduleForLater(
  userId: string,
  input: Record<string, any>,
) {
  return createPost(userId, input, new Date(input.publish_at), false);
}

async function createPost(
  userId: string,
  input: Record<string, any>,
  publishAt: Date | null,
  enqueue: boolean,
) {
  const post = await prisma.post.create({
    data: {
      userId,
      idea: input.idea,
      postType: input.post_type,
      tone: input.tone,
      language: input.language,
      modelUsed: input.model,
      status: "queued",
      publishAt,
    },
  });

  const platforms = input.platforms as Platform[];
  const generated = input.generated_content as Record<
    string,
    { content: string; hashtags?: string[] }
  >;

  const platformPosts = await Promise.all(
    platforms.map((platform) =>
      prisma.platformPost.create({
        data: {
          postId: post.id,
          platform,
          content: generated[platform]?.content ?? "",
          status: "queued",
        },
      }),
    ),
  );

  if (enqueue) {
    await Promise.all(
      platformPosts.map((row) =>
        enqueuePlatformJob({
          platform: row.platform as Platform,
          postId: row.postId,
          platformPostId: row.id,
          userId,
          content: row.content,
          hashtags: generated[row.platform]?.hashtags,
        }),
      ),
    );
  }

  return {
    postId: post.id,
    status: post.status,
    platforms: platformPosts.reduce(
      (acc, row) => {
        acc[row.platform] = { jobId: row.jobId, status: row.status };
        return acc;
      },
      {} as Record<string, { jobId: string | null; status: string }>,
    ),
  };
}

export async function listPostsForUser(
  userId: string,
  query: Record<string, any>,
) {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 10);
  const skip = (page - 1) * limit;

  const where: Record<string, any> = { userId };
  if (query.status) {
    where.status = query.status;
  }
  if (query.platform) {
    where.platformPosts = { some: { platform: query.platform } };
  }
  if (query.from || query.to) {
    where.createdAt = {};
    if (query.from) {
      where.createdAt.gte = new Date(query.from as string);
    }
    if (query.to) {
      where.createdAt.lte = new Date(query.to as string);
    }
  }

  const [items, total] = await Promise.all([
    prisma.post.findMany({
      where,
      include: { platformPosts: true },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.post.count({ where }),
  ]);

  return {
    items,
    meta: { total, page, limit },
  };
}

export async function getPostById(userId: string, id: string) {
  const post = await prisma.post.findFirst({
    where: { id, userId },
    include: { platformPosts: true },
  });
  if (!post) {
    throw new ApiError(404, "NOT_FOUND", "Post not found");
  }
  return post;
}

export async function retryFailedPlatforms(userId: string, postId: string) {
  const post = await prisma.post.findFirst({
    where: { id: postId, userId },
    include: { platformPosts: true },
  });
  if (!post) {
    throw new ApiError(404, "NOT_FOUND", "Post not found");
  }

  const failed = post.platformPosts.filter((row) => row.status === "failed");
  await Promise.all(
    failed.map((row) =>
      enqueuePlatformJob({
        platform: row.platform as Platform,
        postId: row.postId,
        platformPostId: row.id,
        userId,
        content: row.content,
      }),
    ),
  );

  return { retried: failed.length };
}

export async function cancelScheduledPost(userId: string, postId: string) {
  const post = await prisma.post.findFirst({ where: { id: postId, userId } });
  if (!post) {
    throw new ApiError(404, "NOT_FOUND", "Post not found");
  }
  if (post.status === "published") {
    throw new ApiError(400, "ALREADY_PUBLISHED", "Post already published");
  }

  await prisma.$transaction([
    prisma.post.update({
      where: { id: postId },
      data: { status: "cancelled" },
    }),
    prisma.platformPost.updateMany({
      where: { postId, status: "queued" },
      data: { status: "cancelled" },
    }),
  ]);
}
