import request from "supertest";
import { app } from "../src/app.js";
import jwt from "jsonwebtoken";
import { env } from "../src/config/env.js";

function uniqueEmail() {
  return `user${Date.now()}@example.com`;
}

describe("auth", () => {
  it("registers, logs in, refreshes, and revokes old refresh token", async () => {
    const email = uniqueEmail();
    const password = "password123";

    const register = await request(app)
      .post("/api/auth/register")
      .send({ email, password, name: "Test User" });
    expect(register.status).toBe(201);

    const login = await request(app)
      .post("/api/auth/login")
      .send({ email, password });
    expect(login.status).toBe(200);
    expect(login.body.data.accessToken).toBeDefined();
    expect(login.body.data.refreshToken).toBeDefined();

    const oldRefresh = login.body.data.refreshToken as string;
    const refresh = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken: oldRefresh });
    expect(refresh.status).toBe(200);
    expect(refresh.body.data.refreshToken).toBeDefined();

    const refreshAgain = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken: oldRefresh });
    expect(refreshAgain.status).toBe(401);
  });

  it("rejects missing auth token", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
  });

  it("rejects expired auth token", async () => {
    const expiredToken = jwt.sign({ sub: "user123" }, env.JWT_SECRET, { expiresIn: "-10s" });
    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${expiredToken}`);
    expect(res.status).toBe(401);
  });
});
