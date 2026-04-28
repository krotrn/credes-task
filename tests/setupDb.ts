import { prisma } from "../src/config/prisma.js";
import { redis } from "../src/config/redis.js";
import { publishQueues } from "../src/queue/queue.js";

beforeAll(async () => {
  await prisma.$connect();
});

beforeEach(async () => {
  await prisma.platformPost.deleteMany();
  await prisma.post.deleteMany();
  await prisma.socialAccount.deleteMany();
  await prisma.aiKeys.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
  await redis.quit();
  for (const q of Object.values(publishQueues)) {
    await q.close();
  }
});
