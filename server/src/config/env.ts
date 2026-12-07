import dotenv from 'dotenv';

dotenv.config();

const rawClientUrls = process.env.CLIENT_URL || 'http://localhost:5173';
const allowedOrigins = rawClientUrls
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  allowedOrigins,
  mongodbUri: (process.env.MONGODB_URI || '').trim(),
  turnUrl: (process.env.TURN_URL || '').trim(),
  turnUrls: (process.env.TURN_URLS || '')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean),
  turnUsername: (process.env.TURN_USERNAME || '').trim(),
  turnCredential: (process.env.TURN_CREDENTIAL || '').trim(),
} as const;
