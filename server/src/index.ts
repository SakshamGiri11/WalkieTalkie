import http from 'node:http';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { Server } from 'socket.io';
import { connectOptionalDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { apiRouter } from './routes/api.js';
import { roomManager } from './services/roomManager.js';
import { registerSocketHandlers } from './socket/registerHandlers.js';

const app = express();

// Trust proxy headers (Render / Railway / Nginx)
app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);

const corsOriginValidator = (
  origin: string | undefined,
  callback: (err: Error | null, allow?: boolean) => void,
) => {
  // Allow same-origin / curl / healthchecks without Origin header
  if (!origin) {
    callback(null, true);
    return;
  }
  const normalized = origin.replace(/\/+$/, '');
  if (env.allowedOrigins.includes(normalized)) {
    callback(null, true);
    return;
  }
  callback(new Error(`Origin ${origin} not allowed by CORS`));
};

app.use(
  cors({
    origin: corsOriginValidator,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  }),
);

app.use(express.json({ limit: '64kb' }));

// Root & top-level /health convenience endpoint for PaaS probes (Render / Railway)
app.get('/health', (_req, res) => {
  const stats = roomManager.getStats();
  res.json({
    status: 'ok',
    service: 'walkietalkie-signaling',
    uptimeSeconds: Math.round(process.uptime()),
    activeRooms: stats.activeRooms,
    activeParticipants: stats.activeParticipants,
  });
});

app.use('/api', apiRouter);

const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: corsOriginValidator,
    credentials: true,
    methods: ['GET', 'POST'],
  },
  transports: ['websocket', 'polling'],
  pingInterval: 20000,
  pingTimeout: 25000,
});

registerSocketHandlers(io);

async function start() {
  await connectOptionalDatabase();

  httpServer.listen(env.port, () => {
    console.log(
      `[server] WalkieTalkie signaling running on port ${env.port} (${env.nodeEnv})`,
    );
    console.log(`[server] Allowed origins: ${env.allowedOrigins.join(', ')}`);
  });
}

let shuttingDown = false;
async function gracefulShutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[server] Received ${signal}. Closing WalkieTalkie server...`);

  io.close(() => {
    console.log('[socket] Socket.io connections closed.');
  });

  roomManager.clearAllRooms();

  httpServer.close(async () => {
    await disconnectDatabase();
    console.log('[server] Graceful shutdown complete.');
    process.exit(0);
  });

  // Force exit if connections hang past 8 seconds
  setTimeout(() => {
    process.exit(1);
  }, 8000).unref();
}

process.on('SIGINT', () => void gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => void gracefulShutdown('SIGTERM'));

void start();
