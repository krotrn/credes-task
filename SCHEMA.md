# SCHEMA.md — Postly Database & Data Contracts

## 1. Prisma Schema (prisma/schema.prisma)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id               String    @id @default(uuid())
  email            String    @unique
  passwordHash     String    @map("password_hash")
  name             String
  bio              String?
  defaultTone      String    @default("professional") @map("default_tone")
  defaultLanguage  String    @default("en") @map("default_language")
  createdAt        DateTime  @default(now()) @map("created_at")

  refreshTokens    RefreshToken[]
  socialAccounts   SocialAccount[]
  aiKeys           AiKeys?
  posts            Post[]

  @@map("users")
}

model RefreshToken {
  id         String    @id @default(uuid())
  userId     String    @map("user_id")
  tokenHash  String    @map("token_hash")
  expiresAt  DateTime  @map("expires_at")
  revoked    Boolean   @default(false)
  createdAt  DateTime  @default(now()) @map("created_at")

  user       User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("refresh_tokens")
}

model SocialAccount {
  id               String    @id @default(uuid())
  userId           String    @map("user_id")
  platform         String                          // twitter | linkedin | instagram | threads
  accessTokenEnc   String    @map("access_token_enc")
  refreshTokenEnc  String?   @map("refresh_token_enc")
  handle           String?
  connectedAt      DateTime  @default(now()) @map("connected_at")

  user             User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, platform])
  @@map("social_accounts")
}

model AiKeys {
  id               String    @id @default(uuid())
  userId           String    @unique @map("user_id")
  openaiKeyEnc     String?   @map("openai_key_enc")
  anthropicKeyEnc  String?   @map("anthropic_key_enc")
  updatedAt        DateTime  @updatedAt @map("updated_at")

  user             User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("ai_keys")
}

model Post {
  id          String    @id @default(uuid())
  userId      String    @map("user_id")
  idea        String
  postType    String    @map("post_type")
  tone        String
  language    String    @default("en")
  modelUsed   String    @map("model_used")
  status      String    @default("queued")   // queued | processing | partial | published | failed | cancelled
  publishAt   DateTime? @map("publish_at")
  createdAt   DateTime  @default(now()) @map("created_at")

  user            User            @relation(fields: [userId], references: [id], onDelete: Cascade)
  platformPosts   PlatformPost[]

  @@index([userId])
  @@index([status])
  @@index([publishAt])
  @@map("posts")
}

model PlatformPost {
  id           String    @id @default(uuid())
  postId       String    @map("post_id")
  platform     String
  content      String
  status       String    @default("queued")  // queued | processing | published | failed | cancelled
  publishedAt  DateTime? @map("published_at")
  errorMessage String?   @map("error_message")
  attempts     Int       @default(0)
  jobId        String?   @map("job_id")
  createdAt    DateTime  @default(now()) @map("created_at")

  post         Post      @relation(fields: [postId], references: [id], onDelete: Cascade)

  @@index([postId])
  @@index([status])
  @@map("platform_posts")
}
```

---

## 2. API Request / Response Contracts

### Response Envelope

All endpoints return this shape:

```ts
// Success (list)
{
  data: T[],
  meta: { total: number, page: number, limit: number },
  error: null
}

// Success (single)
{
  data: T,
  meta: null,
  error: null
}

// Error
{
  data: null,
  meta: null,
  error: {
    code: string,    // e.g. "INVALID_CREDENTIALS", "VALIDATION_ERROR"
    message: string
  }
}
```

---

### Auth Endpoints

**POST /api/auth/register**
```ts
// Request
{ email: string, password: string, name: string }

// Response 201
{ data: { id, email, name, createdAt }, meta: null, error: null }
```

**POST /api/auth/login**
```ts
// Request
{ email: string, password: string }

// Response 200
{ data: { accessToken: string, refreshToken: string, user: { id, email, name } }, ... }
```

**POST /api/auth/refresh**
```ts
// Request
{ refreshToken: string }

// Response 200
{ data: { accessToken: string, refreshToken: string }, ... }
```

---

### Content Generation

**POST /api/content/generate**
```ts
// Request
{
  idea: string,           // max 500 chars
  post_type: 'announcement' | 'thread' | 'story' | 'promotional' | 'educational' | 'opinion',
  platforms: ('twitter' | 'linkedin' | 'instagram' | 'threads')[],
  tone: 'professional' | 'casual' | 'witty' | 'authoritative' | 'friendly',
  language: string,       // 'en' | 'hi' | 'ar' | ...
  model: 'openai' | 'anthropic'
}

// Response 200
{
  data: {
    generated: {
      twitter?:   { content: string, char_count: number, hashtags: string[] },
      linkedin?:  { content: string, char_count: number, hashtags: string[] },
      instagram?: { content: string, hashtags: string[] },
      threads?:   { content: string }
    },
    model_used: string,
    tokens_used: number
  }
}
```

---

### Posts

**POST /api/posts/publish**
```ts
// Request
{
  idea: string,
  post_type: string,
  platforms: string[],
  tone: string,
  language: string,
  model: string,
  generated_content: { [platform: string]: { content: string, hashtags?: string[] } }
}

// Response 202
{
  data: {
    postId: string,
    status: 'queued',
    platforms: { [platform]: { jobId: string, status: 'queued' } }
  }
}
```

**GET /api/posts?page=1&limit=10&status=published**
```ts
// Response 200
{
  data: Array<{
    id, idea, postType, tone, status, createdAt,
    platformPosts: Array<{ platform, status, publishedAt, errorMessage }>
  }>,
  meta: { total, page, limit }
}
```

---

## 3. Bot Session Shape (Redis)

```ts
interface BotSession {
  state: BotState;
  userId: string | null;       // null until user is linked
  postType: string | null;
  platforms: string[];
  tone: string | null;
  model: 'openai' | 'anthropic' | null;
  idea: string | null;
  generatedContent: GeneratedContent | null;
}

type BotState =
  | 'IDLE'
  | 'PICKING_TYPE'
  | 'PICKING_PLATFORMS'
  | 'PICKING_TONE'
  | 'PICKING_MODEL'
  | 'ENTERING_IDEA'
  | 'CONFIRMING';
```

Redis key: `bot:session:{chatId}`  
TTL: `1800` (30 minutes, refreshed on every message)

---

## 4. BullMQ Job Payload

```ts
interface PublishJobPayload {
  postId: string;
  platformPostId: string;
  userId: string;
  platform: string;
  content: string;
  hashtags?: string[];
}
```

Queue names: `publish-twitter`, `publish-linkedin`, `publish-instagram`, `publish-threads`

---

## 5. Environment Variables Reference

```bash
# .env.example

# Server
NODE_ENV=development
PORT=3000

# Database
DATABASE_URL=postgresql://postgres:password@localhost:5432/postly

# Redis
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your-super-secret-jwt-key-min-32-chars
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_DAYS=7

# Encryption (AES-256 needs 32-byte hex key)
ENCRYPTION_KEY=0000000000000000000000000000000000000000000000000000000000000000

# Telegram
TELEGRAM_BOT_TOKEN=your-bot-token-from-botfather
TELEGRAM_WEBHOOK_SECRET=random-secret-for-webhook-validation
APP_BASE_URL=https://your-deployed-url.com

# AI (Platform fallback keys)
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
```