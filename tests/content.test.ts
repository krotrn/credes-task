import request from "supertest";
import { app } from "../src/app";

describe("content", () => {
  it("requires auth", async () => {
    const res = await request(app).post("/api/content/generate").send({});
    expect(res.status).toBe(401);
  });
});
