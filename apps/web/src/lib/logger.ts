import pino from "pino";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  redact: {
    paths: [
      "req.headers.authorization",
      "headers.authorization",
      "authorization",
      "TSUMU_ADMIN_API_KEY",
      "DATABASE_URL",
    ],
    censor: "[REDACTED]",
  },
});
