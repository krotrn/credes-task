import { prisma } from "../src/config/prisma";
import { updatePostAggregateStatus } from "../src/queue/utils";

describe("queue", () => {
  it("updates aggregate post status", async () => {
    const user = await prisma.user.create({
      data: {
        email: `user${Date.now()}@example.com`,
        passwordHash: "hash",
        name: "Test",
      },
    });
    const post = await prisma.post.create({
      data: {
        userId: user.id,
        idea: "idea",
        postType: "announcement",
        tone: "professional",
        language: "en",
        modelUsed: "openai",
        status: "queued",
      },
    });
    await prisma.platformPost.createMany({
      data: [
        {
          postId: post.id,
          platform: "twitter",
          content: "a",
          status: "published",
        },
        {
          postId: post.id,
          platform: "linkedin",
          content: "b",
          status: "failed",
        },
      ],
    });

    await updatePostAggregateStatus(post.id);
    const updated = await prisma.post.findUnique({ where: { id: post.id } });
    expect(updated?.status).toBe("partial");
  });
});
