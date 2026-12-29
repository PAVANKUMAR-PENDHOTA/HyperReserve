const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config();

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGO_URI: z.string().min(1).default('mongodb://localhost:27017/hyperreserve?replicaSet=rs0'),
  REDIS_URL: z.string().min(1).default('redis://127.0.0.1:6379'),
  REDLOCK_REDIS_URLS: z.string().default(''),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must contain at least 32 characters'),
  JWT_ISSUER: z.string().default('hyperreserve-api'),
  JWT_AUDIENCE: z.string().default('hyperreserve-client'),
  JWT_EXPIRES_IN: z.string().default('1d'),
  HOLD_TTL_SECONDS: z.coerce.number().int().min(30).max(900).default(300),
  MAX_HOLD_SEATS: z.coerce.number().int().min(1).max(20).default(8),
  REDLOCK_TTL_MS: z.coerce.number().int().min(1000).default(8000),
  REQUIRE_REPLICA_SET: z.string().default('true').transform((v) => v.toLowerCase() === 'true'),
  ALLOWED_ORIGIN: z.string().default('http://localhost:5173'),
  LOG_LEVEL: z.string().default('info')
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

module.exports = Object.freeze(parsed.data);
