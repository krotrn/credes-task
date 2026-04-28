# Postly Backend Engine

**Live Deployment URL:** `https://postly.up.railway.app` *(Example placeholder, please update with your actual live URL)*

Postly is a multi-platform AI content publishing system. It allows users to drop a raw idea into a Telegram bot, select target platforms and AI models, and automatically generate and publish platform-specific content.

## Features
- **User Auth & Onboarding:** JWT access/refresh token implementation with rotation and bcrypt password hashing.
- **Social Account Setup:** Add and manage encrypted social OAuth tokens per platform per user.
- **Telegram Bot (Webhook):** A conversational bot using `grammy` with Redis-backed state machine for end-to-end publishing flow.
- **AI Engine:** Integrated with OpenAI and Anthropic Claude APIs to enforce platform rules automatically.
- **Publishing Pipeline:** Reliable queue architecture backed by BullMQ + Redis, with exponential backoffs and per-platform job tracking.
- **REST API:** Complete set of endpoints ready for a dashboard frontend consumption.

## Prerequisites
- Node.js (v18+)
- Docker & Docker Compose
- Telegram Bot Token (from BotFather)
- OpenAI / Anthropic API Keys

## Local Setup & Run

1. **Clone the repository:**
   ```bash
   git clone <your-repo-url>
   cd postly
   ```

2. **Setup environment variables:**
   Copy the example environment file and fill in your secrets.
   ```bash
   cp .env.example .env
   ```
   *(Ensure you have a valid PostgreSQL URL, Redis URL, JWT Secret, Encryption Key, Telegram Bot Token, Webhook Secret, and AI Keys configured).*

3. **Spin up PostgreSQL and Redis:**
   ```bash
   docker-compose up -d
   ```

4. **Install dependencies & Run migrations:**
   ```bash
   pnpm install
   pnpm prisma:generate
   pnpm prisma:migrate
   ```

5. **Start the server:**
   ```bash
   pnpm build
   pnpm start
   ```
   *(For development: `pnpm run dev`)*

## Testing
Run the test suite using Jest:
```bash
pnpm test
```
The suite includes 12 tests covering:
- Auth middleware (missing token, invalid, expired)
- Content generation input validation
- Queue job creation on publish
- Post status retrieval
- Integration test hitting DB
- Telegram bot end-to-end flow

## Environment Variables

Check out the `.env.example` file for all required variables. Essential ones include:
- `PORT` - The API server port (default 3000)
- `DATABASE_URL` - PostgreSQL connection string
- `REDIS_URL` - Redis connection string
- `JWT_SECRET` - Secret for signing JWTs
- `ENCRYPTION_KEY` - 32-byte (64 char hex) AES-256 key for storing keys securely
- `TELEGRAM_BOT_TOKEN` - The bot token from BotFather
- `TELEGRAM_WEBHOOK_SECRET` - A secret token to verify webhook requests from Telegram
- `OPENAI_API_KEY` & `ANTHROPIC_API_KEY` - Optional fallback platform keys

## Telegram Bot Setup
1. Message `@BotFather` on Telegram and use `/newbot` to create your bot.
2. Get the bot token and add it to `.env` as `TELEGRAM_BOT_TOKEN`.
3. Set up the webhook by sending a request to Telegram's API:
   `https://api.telegram.org/bot<YOUR_TOKEN>/setWebhook?url=<YOUR_DEPLOYED_URL>/api/bot/webhook&secret_token=<YOUR_WEBHOOK_SECRET>`
4. Message the bot with `/start` to begin the conversational flow!

## Architecture & Design
Please refer to `ARCHITECTURE.md` for a comprehensive look at the high-level data flow, database schema design, and BullMQ queue architecture. 

**Key Design Decisions:**
- **Express.js:** Used for routing. A fast, well-supported runtime optimal for REST API building.
- **Prisma ORM:** Used for type-safe database queries and intuitive schema definitions/migrations.
- **Redis State Machine:** Used for the Telegram Bot conversation state to keep the stateless API fast and free up the DB.
- **Queue Architecture (One Job per Platform):** Allows independent tracking and retries per platform, facilitating partial failure recovery (e.g., Twitter fails while LinkedIn succeeds).

## AI Policy Transparency
Please review `AI_USAGE.md` for our usage of AI assistance during the development of this application.

## API Documentation
A complete set of testable endpoints is available. Please import the `postly.postman_collection.json` file located in the root of the repository into Postman or Bruno to view and test all endpoints.
