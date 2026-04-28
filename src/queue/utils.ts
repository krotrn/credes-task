import { prisma } from "../config/prisma.js";

export async function updatePostAggregateStatus(postId: string) {
  const rows = await prisma.platformPost.findMany({
    where: { postId },
    select: { status: true },
  });

  if (rows.length === 0) return;

  const statuses = rows.map((r) => r.status);
  const allPublished = statuses.every((s) => s === "published");
  const allFailed = statuses.every((s) => s === "failed");
  const anyFailed = statuses.some((s) => s === "failed");
  const anyProcessing = statuses.some((s) => s === "processing");

  let status = "queued";
  if (allPublished) status = "published";
  else if (allFailed) status = "failed";
  else if (anyFailed) status = "partial";
  else if (anyProcessing) status = "processing";

  await prisma.post.update({
    where: { id: postId },
    data: { status },
  });
}
