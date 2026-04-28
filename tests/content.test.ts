import request from "supertest";
import { app } from "../src/app.js";

async function getAccessToken() {
  const email = `user${Date.now()}@example.com`;
  const password = "Password123!";
  const reg = await request(app)
    .post("/api/auth/register")
    .send({ email, password, name: "Test" });
  if (reg.status !== 201) console.error("REG:", reg.body);
  const login = await request(app)
    .post("/api/auth/login")
    .send({ email, password });
  if (login.status !== 200) console.error("LOGIN:", login.body);
  return login.body.data?.accessToken as string;
}

describe("content", () => {
  it("requires auth", async () => {
    const res = await request(app).post("/api/content/generate").send({});
    expect(res.status).toBe(401);
  });

  it("validates request payload", async () => {
    const token = await getAccessToken();
    const res = await request(app)
      .post("/api/content/generate")
      .set("Authorization", `Bearer ${token}`)
      .send({ idea: "hi" });
    expect(res.status).toBe(400);
  });
});
