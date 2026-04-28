import request from "supertest";
import { app } from "../src/app.js";

async function getAccessToken() {
  const email = `user${Date.now()}@example.com`;
  const password = "Password123!";
  const reg = await request(app)
    .post("/api/auth/register")
    .send({ email, password, name: "Test User" });
  if (reg.status !== 201) console.error("REG:", reg.body);
  const login = await request(app)
    .post("/api/auth/login")
    .send({ email, password });
  if (login.status !== 200) console.error("LOGIN:", login.body);
  return login.body.data?.accessToken as string;
}

describe("posts", () => {
  it("requires auth", async () => {
    const res = await request(app).get("/api/posts");
    expect(res.status).toBe(401);
  });

  it("creates a scheduled post", async () => {
    const token = await getAccessToken();
    const publishAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const payload = {
      idea: "Launch update",
      post_type: "announcement",
      platforms: ["twitter"],
      tone: "professional",
      language: "en",
      model: "openai",
      publish_at: publishAt,
      generated_content: {
        twitter: { content: "Hello world" },
      },
    };

    const res = await request(app)
      .post("/api/posts/schedule")
      .set("Authorization", `Bearer ${token}`)
      .send(payload);
    expect(res.status).toBe(202);
    expect(res.body.data.postId).toBeDefined();
  });

  it("retrieves a post with its status", async () => {
    const token = await getAccessToken();
    const payload = {
      idea: "Status test",
      post_type: "thread",
      platforms: ["twitter"],
      tone: "casual",
      language: "en",
      model: "openai",
      generated_content: {
        twitter: { content: "Status check" },
      },
    };

    const publishRes = await request(app)
      .post("/api/posts/publish")
      .set("Authorization", `Bearer ${token}`)
      .send(payload);
    
    expect(publishRes.status).toBe(202);
    const postId = publishRes.body.data.postId;

    const getRes = await request(app)
      .get(`/api/posts/${postId}`)
      .set("Authorization", `Bearer ${token}`);
    
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.id).toBe(postId);
    expect(getRes.body.data.platformPosts).toBeDefined();
    expect(getRes.body.data.platformPosts.length).toBe(1);
    expect(getRes.body.data.platformPosts[0].status).toBe("queued");
  });
});
