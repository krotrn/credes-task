import request from "supertest";
import { app } from "../src/app";

describe("posts", () => {
  it("requires auth", async () => {
    const res = await request(app).get("/api/posts");
    expect(res.status).toBe(401);
  });
});
