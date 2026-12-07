import { Router } from 'express';
import { isDatabaseConnected } from '../config/db.js';
import { getIceServers } from '../config/iceServers.js';
import { ChannelMetric } from '../models/ChannelMetric.js';
import { UserProfile } from '../models/UserProfile.js';
import {
  isValidChannelCode,
  MAX_PARTICIPANTS_PER_ROOM,
  normalizeChannelCode,
  roomManager,
} from '../services/roomManager.js';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  const stats = roomManager.getStats();
  res.json({
    status: 'ok',
    service: 'walkietalkie-signaling',
    uptimeSeconds: Math.round(process.uptime()),
    databaseConnected: isDatabaseConnected(),
    activeRooms: stats.activeRooms,
    activeParticipants: stats.activeParticipants,
    timestamp: new Date().toISOString(),
  });
});

apiRouter.get('/ice-servers', (_req, res) => {
  res.json({
    iceServers: getIceServers(),
  });
});

apiRouter.post('/rooms', (req, res) => {
  const preferredCode =
    typeof req.body?.code === 'string' ? req.body.code : undefined;

  if (preferredCode) {
    const normalized = normalizeChannelCode(preferredCode);
    if (!isValidChannelCode(normalized)) {
      res.status(400).json({
        error: 'INVALID_CODE',
        message: 'Channel code must match WT-XXXX.',
      });
      return;
    }
  }

  const room = roomManager.createRoom(preferredCode);
  res.status(201).json({
    code: room.code,
    maxParticipants: MAX_PARTICIPANTS_PER_ROOM,
    participantCount: room.participants.size,
  });
});

apiRouter.get('/rooms/:code', (req, res) => {
  const normalized = normalizeChannelCode(req.params.code || '');
  if (!isValidChannelCode(normalized)) {
    res.status(400).json({
      error: 'INVALID_CODE',
      message: 'Invalid channel code format. Expected WT-XXXX.',
    });
    return;
  }

  const info = roomManager.getRoomInfo(normalized);
  res.json(info);
});

/**
 * Optional lightweight recent channel metrics (anonymous metadata only, zero chat).
 */
apiRouter.get('/metrics/recent', async (_req, res) => {
  if (!isDatabaseConnected()) {
    res.json({ metrics: [], storageMode: 'in-memory' });
    return;
  }

  try {
    const metrics = await ChannelMetric.find()
      .sort({ endedAt: -1 })
      .limit(10)
      .lean();
    res.json({ metrics, storageMode: 'mongodb' });
  } catch {
    res.json({ metrics: [], storageMode: 'in-memory' });
  }
});

/**
 * Optional lightweight display profile persistence (no auth friction required).
 */
apiRouter.put('/profile', async (req, res) => {
  if (!isDatabaseConnected()) {
    res.json({ saved: false, storageMode: 'in-memory' });
    return;
  }

  const clientId =
    typeof req.body?.clientId === 'string' ? req.body.clientId.trim() : '';
  const displayName =
    typeof req.body?.displayName === 'string'
      ? req.body.displayName.trim().slice(0, 32)
      : '';
  const preferredAudioOnly = Boolean(req.body?.preferredAudioOnly);

  if (!clientId || !displayName) {
    res.status(400).json({ error: 'clientId and displayName are required.' });
    return;
  }

  try {
    const profile = await UserProfile.findOneAndUpdate(
      { clientId },
      { displayName, preferredAudioOnly },
      { upsert: true, new: true },
    ).lean();
    res.json({ saved: true, profile });
  } catch {
    res.status(500).json({ saved: false });
  }
});
