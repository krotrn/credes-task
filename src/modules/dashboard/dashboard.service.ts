import { prisma } from "../../config/prisma.js";

export async function getDashboardStats(userId: string) {
  const [total, published] = await Promise.all([
    prisma.post.count({ where: { userId } }),
    prisma.post.count({ where: { userId, status: "published" } }),
  ]);

  const byPlatform = await prisma.platformPost.groupBy({
    by: ["platform"],
    where: { post: { userId } },
    _count: { _all: true },
  });

  const successRate = total === 0 ? 0 : Math.round((published / total) * 100);

  return {
    total_posts: total,
    success_rate: successRate,
    posts_per_platform: byPlatform.map((row) => ({
      platform: row.platform,
      count: row._count._all,
    })),
  };
}
