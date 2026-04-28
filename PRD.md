# PRD — Postly: Multi-Platform AI Content Publishing Engine

## 1. Overview

| Field | Value |
|---|---|
| Product | Postly |
| Type | Backend Internship Assignment |
| Owner | Credes TechLabs Private Limited |
| Deadline | Day 4 EOD from receipt |
| Submission | Public GitHub repo + Live URL |

Postly is a server-side system that lets a user drop a raw content idea into a Telegram bot, pick platforms and an AI model, and have platform-specific content generated and published automatically — no dashboard needed for the core flow.

---

## 2. Problem Statement

Content creators publishing across Twitter/X, LinkedIn, Instagram, and Threads must:
- Manually rewrite content for each platform's format and character constraints
- Switch between multiple apps and interfaces
- Track post status per platform separately

Postly eliminates all of this via a single Telegram conversation.

---

## 3. User Personas

### Primary — Solo Creator / Founder
- Posts across 2–4 social platforms daily
- Non-technical; needs dead-simple UX
- Values speed and tone consistency

### Secondary — Developer / Power User
- Uses the REST API or builds custom flows on top
- Wants control over AI model and API key

---

## 4. Core User Journey

```
User opens Telegram → /post
  → picks post type (Announcement / Thread / Story / Promotional / Educational / Opinion)
  → picks platforms (Twitter, LinkedIn, Instagram, Threads — multi-select)
  → picks tone (Professional / Casual / Witty / Authoritative / Friendly)
  → picks AI model (GPT-4o / Claude Sonnet)
  → types raw idea (max 500 chars)
  → receives per-platform preview
  → confirms → posts queued → platform APIs called
  → status returned per platform
```

---

## 5. Functional Requirements

### 5.1 Auth & Onboarding
- `POST /api/auth/register` — email + password + name
- `POST /api/auth/login` — returns `access_token` (15 min JWT) + `refresh_token` (7 day, stored in DB)
- `POST /api/auth/refresh` — rotates refresh token
- `POST /api/auth/logout` — invalidates refresh token in DB
- `GET /api/auth/me` — current user
- Passwords: bcrypt cost ≥ 12
- All protected routes gated by JWT middleware

### 5.2 User Profile & Social Accounts
- `PUT /api/user/profile` — name, bio, default_tone, default_language
- `GET /api/user/profile`
- `POST /api/user/social-accounts` — platform + tokens (encrypted at rest, AES-256)
- `GET /api/user/social-accounts`
- `DELETE /api/user/social-accounts/:id`
- `PUT /api/user/ai-keys` — store encrypted OpenAI + Anthropic keys

### 5.3 Telegram Bot
- Webhook-based (not polling) in production
- Conversation state stored in Redis, keyed by `chat_id`, TTL = 30 min
- Full stateful multi-step flow (type → platforms → tone → model → idea → preview → confirm)
- Commands: `/start`, `/post`, `/status` (last 5 posts), `/accounts`, `/help`
- Edge cases: unexpected input, session timeout, API failure messages

### 5.4 AI Content Engine
- `POST /api/content/generate`
- Input: `{ idea, post_type, platforms, tone, language, model }`
- Output: per-platform `{ content, char_count, hashtags }`
- Enforced platform rules:
  - Twitter: ≤280 chars, 2–3 hashtags, punchy opener
  - LinkedIn: 800–1300 chars, professional tone always, 3–5 hashtags
  - Instagram: caption + 10–15 hashtags, emoji-friendly
  - Threads: ≤500 chars, conversational
- Uses user's own API key (from `ai_keys`) if available, falls back to platform key
- Both OpenAI and Anthropic must be real integrations (no mocks)

### 5.5 Publishing Engine
- `POST /api/posts/publish` — immediate publish
- `POST /api/posts/schedule` — scheduled publish (`publish_at` timestamp)
- `GET /api/posts` — paginated list with per-platform status
- `GET /api/posts/:id` — single post detail
- `POST /api/posts/:id/retry` — retry failed jobs
- `DELETE /api/posts/:id` — cancel scheduled post
- One BullMQ job per platform per post
- Retry: 3 attempts, exponential backoff (1s → 5s → 25s)
- Failed jobs stored in DB with error reason
- Job statuses: `queued | processing | published | failed | cancelled`

### 5.6 Dashboard REST API
- `GET /api/dashboard/stats`
- `GET /api/posts?page&limit&status&platform&date_range`
- Consistent response envelope: `{ data, meta: { total, page, limit }, error }`

---

## 6. Non-Functional Requirements

| Requirement | Target |
|---|---|
| Auth security | bcrypt cost 12, AES-256 token encryption, JWT rotation |
| API keys at rest | AES-256-CBC encrypted in DB |
| No secrets in code | `.env` only, never committed |
| Queue reliability | Per-platform jobs, exponential backoff, DLQ logging |
| Session TTL | Redis sessions expire after 30 min inactivity |
| Bot mode | Webhook (not polling) in production |
| Deployment | Live URL, stays up ≥ 7 days post-submission |
| Tests | ≥ 5 meaningful Jest + Supertest tests |
| Docker | `docker-compose up` spins full local stack |

---

## 7. Out of Scope (for this submission)

- Frontend dashboard UI
- Full OAuth callback (scaffolding acceptable; full impl is bonus)
- WhatsApp bot (bonus)
- Analytics per post from platform APIs (bonus)
- Language auto-detection (bonus)

---

## 8. Success Criteria

- Telegram bot completes end-to-end flow and posts to at least one real platform
- All required endpoints return correct status codes and response envelopes
- Queue jobs are created, retried on failure, and status is tracked in DB
- Commit history shows incremental, meaningful progression
- Live URL is accessible at submission time