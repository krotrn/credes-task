import { prisma } from "../../src/config/prisma.js";

describe("db", () => {
  it("connects and queries", async () => {
    const count = await prisma.user.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });
});
