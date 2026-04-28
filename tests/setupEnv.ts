process.env.NODE_ENV ||= "test";
process.env.PORT ||= "0";
process.env.DATABASE_URL ||=
  "postgresql://postgres:password@localhost:5432/postly_test";
process.env.REDIS_URL ||= "redis://localhost:6379";
process.env.JWT_SECRET ||= "test-secret-key-min-32-characters";
process.env.JWT_ACCESS_EXPIRES_IN ||= "15m";
process.env.JWT_REFRESH_EXPIRES_DAYS ||= "7";
process.env.ENCRYPTION_KEY ||=
  "0000000000000000000000000000000000000000000000000000000000000000";
process.env.TELEGRAM_BOT_TOKEN ||= "test-telegram-token";
process.env.TELEGRAM_WEBHOOK_SECRET ||= "test-telegram-secret";
process.env.APP_BASE_URL ||= "http://localhost:3000";
