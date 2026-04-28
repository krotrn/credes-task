# AI_USAGE.md — Postly

This document records how AI tools were used during development of Postly, as required by the Credes TechLabs submission policy.

---

## Policy Summary

AI tools (Copilot, Cursor, Claude, ChatGPT) were used as **force multipliers on existing knowledge** — to move faster on things already understood, validate decisions, and reduce boilerplate. Every section of code that was AI-assisted was reviewed, understood, and either accepted, modified, or rejected. Nothing was pasted blindly.

---

## Usage Log

### 1. Project Setup & Configuration

**Tool**: Claude / Cursor  
**Task**: Generate `tsconfig.json` strict config, eslint + prettier base config  
**What I changed**: Adjusted `paths` to match actual directory structure; added `noUncheckedIndexedAccess` which the generated config omitted  
**Why I understand it**: TypeScript compiler options are part of my regular workflow; I reviewed each flag

---

### 2. Prisma Schema

**Tool**: Claude  
**Task**: Draft initial Prisma schema from the assignment's SQL hints  
**What I changed**:
- Changed `@id @default(cuid())` to `@default(uuid())` — UUIDs are more portable and don't leak creation order
- Added composite `@@unique([userId, platform])` on `SocialAccount` — AI didn't include this; I added it to enforce one platform per user
- Added `@@index([publishAt])` with partial index concept (handled at migration level) for scheduled post queries

**What I validated**: Ran `prisma validate`, checked generated migration SQL to confirm index definitions matched intent

---

### 3. Auth Module

**Tool**: Cursor (autocomplete) + Claude (review)  
**Task**: Scaffold JWT access + refresh token pattern  
**What I changed**:
- AI generated a stateless refresh token (just another JWT). I rewrote it to store a hashed token in the DB — the assignment requires server-side revocation, which stateless JWTs don't support
- Added token rotation: AI's initial draft re-used the same refresh token; I implemented revoke-and-reissue on every use
- Replaced `crypto.randomBytes` with `uuid` for refresh token generation for readability, then switched back — UUIDs are not cryptographically suitable for secret tokens; raw `randomBytes(32).toString('hex')` is correct

**What I understand**: The access/refresh pattern, bcrypt cost factors, why refresh tokens must be stored for revocation

---

### 4. AES-256 Encryption Utility

**Tool**: Claude  
**Task**: Write `lib/crypto.ts` for encrypting/decrypting OAuth tokens and API keys  
**Prompt used**: "Write a Node.js AES-256-CBC encrypt/decrypt utility using the built-in `crypto` module. IV must be random per encryption and stored alongside the ciphertext."  
**What I changed**:
- AI returned a version that base64-encoded IV and ciphertext separately with a `:`; I kept this but changed the delimiter to `::` to avoid any base64 padding collisions
- Added explicit `Buffer.from(key, 'hex')` with a length assertion to catch misconfigured `ENCRYPTION_KEY` at startup

**What I understand**: CBC mode requires a random IV per encryption; the IV is not secret but must be stored; the key must be exactly 32 bytes for AES-256

---

### 5. BullMQ Queue Architecture

**Tool**: Claude  
**Task**: Design per-platform queue structure with retry backoff  
**What I changed**:
- AI generated a single `publish` queue with platform as a job data field. I split into per-platform queues (`publish-twitter`, etc.) — this allows independent scaling and retry policies per platform
- AI's backoff was linear (1s, 2s, 3s). I changed to exponential (1s → 5s → 25s) as specified in the brief
- Added dead-letter handling: on job exhaustion, worker explicitly updates `platform_posts.status = 'failed'` and writes `error_message` — AI omitted this

**What I understand**: BullMQ `attempts` + `backoff` options, worker event hooks (`failed`, `completed`), how to access exhausted job data

---

### 6. Telegram Bot State Machine

**Tool**: Cursor + Claude  
**Task**: Design and implement the multi-step bot flow with Redis sessions  
**What I changed**:
- AI proposed a single large `onMessage` handler with if/else chains. I refactored into a state-machine pattern with separate step handler files per state — much easier to test and extend
- Added explicit TTL reset on every message (AI's version set TTL only on session creation)
- Added `CONFIRMING` state for the preview → post step; AI's version jumped directly from idea input to publishing without a confirmation step

**What I understand**: Telegram Bot API callback_data format, inline keyboard markup, how grammy middleware chains work

---

### 7. AI Content Engine Prompt

**Tool**: Claude (prompt design consultation)  
**Task**: Design the system prompt for platform-specific content generation  
**What I changed**:
- AI's initial prompt was verbose prose. I restructured it as a numbered constraint list per platform with explicit JSON output schema — this consistently produces parseable output
- Added explicit instruction: "Return ONLY the JSON object. No preamble, no explanation, no markdown fences." — critical to prevent parse failures

**What I understand**: LLM output is non-deterministic; enforcing JSON output requires explicit instruction in both the system prompt and a validation layer in the service

---

### 8. Test Scaffolding

**Tool**: Claude  
**Task**: Generate Jest + Supertest test stubs for auth endpoints  
**What I changed**:
- AI generated tests that shared a single `app` import; I added a `beforeAll`/`afterAll` to properly start and close the server to avoid port conflicts in CI
- Added a test for expired token rejection — AI's suite only tested valid and missing tokens
- Replaced hardcoded test user credentials with `faker` generated values to avoid test pollution

**What I understand**: Supertest internals, why server lifecycle matters in tests, the difference between unit and integration tests in this context

---

### 9. Docker Setup

**Tool**: Claude  
**Task**: Generate `Dockerfile` and update `docker-compose.yml` for production build  
**What I changed**:
- Added multi-stage build (AI generated single stage) — keeps the production image lean
- Added `prisma generate` in the build stage, not the runtime stage — AI placed it in the CMD which regenerated the client on every container start
- Switched to non-root user in runtime stage

**What I understand**: Docker layer caching, why Prisma engine binaries must match the target OS, multi-stage build benefits

---

## Summary

| Section | AI Tool | Contribution | My Changes |
|---|---|---|---|
| Project config | Cursor | Boilerplate tsconfig, eslint | Flags adjusted, paths fixed |
| Prisma schema | Claude | Initial schema draft | Unique constraints, indexes added |
| Auth | Cursor + Claude | JWT pattern scaffold | Rewrote refresh token to be DB-backed |
| Crypto util | Claude | AES-256 utility | Delimiter fix, key validation |
| Queue | Claude | Queue skeleton | Split per-platform, fixed backoff, DLQ |
| Bot | Cursor + Claude | Handler scaffold | State machine refactor, TTL fix |
| Prompts | Claude | Prompt draft | Restructured for JSON output reliability |
| Tests | Claude | Test stubs | Server lifecycle, expired token test |
| Docker | Claude | Dockerfile | Multi-stage, Prisma in build stage |