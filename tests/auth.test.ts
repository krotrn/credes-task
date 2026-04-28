import request from "supertest";
import { app } from "../src/app";

describe("auth", () => {
  it("returns 400 for invalid payload", async () => {
    const res = await request(app).post("/api/auth/register").send({});
    expect(res.status).toBe(400);
  });
});
