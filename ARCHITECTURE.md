# ARCHITECTURE.md — Postly System Design

## 1. High-Level Data Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                        USER INTERFACES                          │
│                                                                 │
│   Telegram Bot (webhook)          REST API (dashboard/3rd party)│
└──────────────┬──────────────────────────┬───────────────────────┘
               │                          │
               ▼                          ▼
┌─────────────────────────────────────────────────────────────────┐
│                      EXPRESS.JS API SERVER                      │
│                                                                 │
│  ┌────────────┐  ┌──────────────┐  ┌──────────────────────┐   │
│  │ Auth Routes│  │ Bot Webhook  │  │ Post / Content Routes│   │
│  └─────┬──────┘  └──────┬───────┘  └──────────┬───────────┘   │
│        │                │                       │               │
│        ▼                ▼                       ▼               │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │              Service Layer                              │   │
│  │  AuthService  BotService  ContentService  PostService   │   │
│  └──────────┬────────────────────────────────┬────────────┘   │
│             │                                │                  │
│             ▼                                ▼                  │
│  ┌──────────────────┐             ┌──────────────────────┐     │
│  │   Prisma ORM     │             │   AI Engine          │     │
│  │   (PostgreSQL)   │             │  OpenAI / Anthropic  │     │
│  └──────────────────┘             └──────────────────────┘     │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │              BullMQ Publishing Queue (Redis)             │  │
│  │  [twitter-job] [linkedin-job] [instagram-job] [threads]  │  │
│  └──────────────────────────┬───────────────────────────────┘  │
└─────────────────────────────┼───────────────────────────────────┘
                              │
                              ▼
           ┌──────────────────────────────────┐
           │     Platform API Workers         │
           │  Twitter | LinkedIn | Instagram  │
           │  Threads                         │
           └──────────────────────────────────┘
```

---

## 2. Directory Structure

```
postly/
├── src/
│   ├── config/
│   │   ├── env.ts              # Zod-validated env vars
│   │   ├── prisma.ts           # Prisma client singleton
│   │   └── redis.ts            # IORedis client
│   ├── middleware/
│   │   ├── auth.middleware.ts  # JWT validation
│   │   ├── error.middleware.ts # Global error handler
│   │   └── validate.middleware.ts
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.routes.ts
│   │   │   ├── auth.controller.ts
│   │   │   └── auth.service.ts
│   │   ├── user/
│   │   │   ├── user.routes.ts
│   │   │   ├── user.controller.ts
│   │   │   └── user.service.ts
│   │   ├── content/
│   │   │   ├── content.routes.ts
│   │   │   ├── content.controller.ts
│   │   │   ├── content.service.ts
│   │   │   └── prompts/
│   │   │       ├── system.prompt.ts
│   │   │       └── platform.rules.ts
│   │   ├── posts/
│   │   │   ├── posts.routes.ts
│   │   │   ├── posts.controller.ts
│   │   │   └── posts.service.ts
│   │   ├── bot/
│   │   │   ├── bot.ts          # Bot instance setup
│   │   │   ├── bot.routes.ts   # Webhook handler route
│   │   │   ├── bot.handler.ts  # Message/callback routing
│   │   │   ├── bot.session.ts  # Redis session helpers
│   │   │   └── steps/
│   │   │       ├── start.step.ts
│   │   │       ├── type.step.ts
│   │   │       ├── platforms.step.ts
│   │   │       ├── tone.step.ts
│   │   │       ├── model.step.ts
│   │   │       ├── idea.step.ts
│   │   │       └── confirm.step.ts
│   │   └── dashboard/
│   │       ├── dashboard.routes.ts
│   │       └── dashboard.controller.ts
│   ├── queue/
│   │   ├── queue.ts            # BullMQ queue definitions
│   │   ├── workers/
│   │   │   ├── twitter.worker.ts
│   │   │   ├── linkedin.worker.ts
│   │   │   ├── instagram.worker.ts
│   │   │   └── threads.worker.ts
│   │   └── scheduler.ts        # Scheduled post dispatcher
│   ├── lib/
│   │   ├── crypto.ts           # AES-256 encrypt/decrypt
│   │   ├── jwt.ts              # Sign / verify helpers
│   │   └── response.ts         # Envelope builder
│   └── app.ts                  # Express app setup
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── tests/
│   ├── auth.test.ts
│   ├── content.test.ts
│   ├── queue.test.ts
│   ├── posts.test.ts
│   └── integration/
│       └── db.test.ts
├── docker-compose.yml
├── Dockerfile
├── .env.example
└── package.json
```

---

## 3. Database Schema Design

```sql
-- Users
users (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email       TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name        TEXT NOT NULL,
  bio         TEXT,
  default_tone TEXT DEFAULT 'professional',
  default_language TEXT DEFAULT 'en',
  created_at  TIMESTAMPTZ DEFAULT now()
)
INDEX: users_email_idx ON users(email)

-- Refresh tokens (stored, rotatable)
refresh_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID REFERENCES users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL,       -- bcrypt hash of the raw token
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked     BOOLEAN DEFAULT false,
  created_at  TIMESTAMPTZ DEFAULT now()
)
INDEX: refresh_tokens_user_id_idx ON refresh_tokens(user_id)

-- Social accounts (one row per platform per user)
social_accounts (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID REFERENCES users(id) ON DELETE CASCADE,
  platform          TEXT NOT NULL,           -- twitter | linkedin | instagram | threads
  access_token_enc  TEXT NOT NULL,           -- AES-256 encrypted
  refresh_token_enc TEXT,
  handle            TEXT,
  connected_at      TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, platform)
)

-- AI keys (one row per user)
ai_keys (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  openai_key_enc    TEXT,
  anthropic_key_enc TEXT,
  updated_at        TIMESTAMPTZ DEFAULT now()
)

-- Posts (one row per publish action)
posts (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID REFERENCES users(id) ON DELETE CASCADE,
  idea         TEXT NOT NULL,
  post_type    TEXT NOT NULL,
  tone         TEXT NOT NULL,
  language     TEXT DEFAULT 'en',
  model_used   TEXT NOT NULL,
  status       TEXT DEFAULT 'queued',   -- queued | processing | partial | published | failed | cancelled
  publish_at   TIMESTAMPTZ,             -- NULL = immediate
  created_at   TIMESTAMPTZ DEFAULT now()
)
INDEX: posts_user_id_idx ON posts(user_id)
INDEX: posts_status_idx  ON posts(status)
INDEX: posts_publish_at_idx ON posts(publish_at) WHERE publish_at IS NOT NULL

-- Per-platform publishing results
platform_posts (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id       UUID REFERENCES posts(id) ON DELETE CASCADE,
  platform      TEXT NOT NULL,
  content       TEXT NOT NULL,
  status        TEXT DEFAULT 'queued',  -- queued | processing | published | failed | cancelled
  published_at  TIMESTAMPTZ,
  error_message TEXT,
  attempts      INT DEFAULT 0,
  job_id        TEXT,                   -- BullMQ job ID for tracing
  created_at    TIMESTAMPTZ DEFAULT now()
)
INDEX: platform_posts_post_id_idx ON platform_posts(post_id)
INDEX: platform_posts_status_idx  ON platform_posts(status)
```

### Schema Decisions
- **UUID PKs**: avoids sequential ID enumeration in the API
- **Encrypted token columns**: AES-256-CBC with a server-side secret; never stored plaintext
- **`platform_posts` separate table**: allows per-platform status tracking and partial failure handling without polluting the `posts` row
- **`refresh_tokens` as table rows**: enables server-side revocation and rotation; pure stateless JWTs can't be invalidated
- **`UNIQUE(user_id, platform)` on social_accounts**: one active account per platform per user; update in place on re-connect

---

## 4. Queue Architecture

```
Publishing Request
      │
      ▼
PostService.publish()
  └─ creates `posts` row (status: queued)
  └─ creates `platform_posts` rows (one per platform)
  └─ enqueues one BullMQ job per platform:
       Queue: "publish-{platform}"
       Payload: { postId, platformPostId, userId, content, platform }

BullMQ Worker (per platform)
  └─ picks up job
  └─ updates platform_posts.status = 'processing'
  └─ calls platform API
  ├─ SUCCESS → status = 'published', published_at = now()
  └─ FAILURE → attempts++, re-queue with backoff
               if attempts >= 3 → status = 'failed', error_message saved

Retry Policy:
  attempt 1: immediate
  attempt 2: +5s delay
  attempt 3: +25s delay
  after 3 failures: job moves to BullMQ dead-letter, DB row = 'failed'

Partial Failure:
  - Each platform job is independent
  - posts.status = 'partial' if some platforms succeed, some fail
  - posts.status = 'published' only if all succeed
  - posts.status = 'failed' if all fail
```

---

## 5. Bot Conversation State Machine (Redis)

```
Key:    bot:session:{chatId}
TTL:    1800s (30 min, reset on each message)
Value:  JSON blob

State machine:

IDLE
  → /post or /start → PICKING_TYPE

PICKING_TYPE
  → user picks type → PICKING_PLATFORMS

PICKING_PLATFORMS
  → user picks platforms (multi-select, "Done" to confirm) → PICKING_TONE

PICKING_TONE
  → user picks tone → PICKING_MODEL

PICKING_MODEL
  → user picks model → ENTERING_IDEA

ENTERING_IDEA
  → user sends free text → CONFIRMING
  (bot calls AI engine, sends preview)

CONFIRMING
  → "Yes, Post Now" → publish, back to IDLE
  → "Edit Idea"     → back to ENTERING_IDEA
  → "Cancel"        → discard, back to IDLE

Session JSON shape:
{
  "state": "PICKING_PLATFORMS",
  "userId": "uuid",
  "postType": "announcement",
  "platforms": ["twitter", "linkedin"],
  "tone": null,
  "model": null,
  "idea": null,
  "generatedContent": null
}
```

---

## 6. AI Prompt Architecture

```
System Prompt (injected per request):
  - Enforce all platform character limits
  - Inject user tone and language
  - Require JSON output only (structured response)

User Prompt:
  "Generate social media content for the following idea: {idea}
   Post type: {post_type}
   Platforms: {platforms[]}
   Tone: {tone}
   Language: {language}
   Return JSON only — no preamble."

Response schema expected:
{
  "twitter":   { "content": "...", "hashtags": [] },
  "linkedin":  { "content": "...", "hashtags": [] },
  "instagram": { "content": "...", "hashtags": [] },
  "threads":   { "content": "..." }
}
```

---

## 7. Security Design

| Concern | Approach |
|---|---|
| Passwords | bcrypt, cost factor 12 |
| Access tokens | JWT, 15 min expiry, HS256 signed with `JWT_SECRET` |
| Refresh tokens | Random UUID stored as bcrypt hash in DB; rotated on every use |
| Social OAuth tokens | AES-256-CBC encrypted with `ENCRYPTION_KEY` before DB insert |
| User AI keys | Same AES-256-CBC encryption |
| Telegram webhook | Verify `X-Telegram-Bot-Api-Secret-Token` header |
| Rate limiting | `express-rate-limit` on auth endpoints (bonus: per-user Redis counter) |

---

## 8. Partial Failure Handling

When a user posts to 3 platforms and Twitter fails:

1. Twitter `platform_posts` row → `status: failed`, `error_message` saved, `attempts: 3`
2. LinkedIn and Instagram rows → `status: published`
3. `posts.status` → `partial`
4. Telegram bot receives callback and replies: "✅ LinkedIn posted | ✅ Instagram posted | ❌ Twitter failed — retry with /retry {postId}"
5. `POST /api/posts/:id/retry` re-enqueues only the failed `platform_posts` rows

---

## 9. Key Design Decisions & Trade-offs

| Decision | Rationale |
|---|---|
| **Fastify over Express** | ~2× faster req/s, built-in schema validation, better TypeScript support. Defensible for a content pipeline with potential high throughput. *(Choose one and justify in README)* |
| **Prisma over Knex** | Type-safe query builder + migration management out of box. Knex is faster for raw queries but Prisma reduces schema drift risk significantly for a team. |
| **One job per platform** | Allows independent retry, partial success tracking, and platform-specific worker scaling. A monolithic job would retry all platforms even if only one failed. |
| **Refresh tokens in DB** | Enables server-side invalidation on logout and account compromise. Pure stateless refresh tokens cannot be revoked. |
| **Redis for bot sessions** | Low-latency reads for every bot message; TTL-based cleanup is free; no DB writes per message step. |
| **AES-256-CBC for tokens** | Symmetric encryption is sufficient here (server encrypts and decrypts); asymmetric would add unnecessary complexity without benefit for at-rest storage. |

---

## 10. Known Limitations

- Full OAuth callback for Twitter/LinkedIn is scaffolded, not implemented (bonus)
- Instagram and Threads posting via API requires approved app credentials — mocked at worker level if credentials unavailable
- No horizontal worker scaling in this setup (single process); would need worker fleet + separate process for production scale