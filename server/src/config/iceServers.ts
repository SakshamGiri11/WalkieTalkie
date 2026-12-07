import { env } from './env.js';

export interface IceServerConfig {
  urls: string | string[];
  username?: string;
  credential?: string;
}

const DEFAULT_STUN_SERVERS: IceServerConfig[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
];

/**
 * Returns WebRTC ICE servers combining reliable public Google STUN servers
 * with optional environment-driven TURN credentials for symmetric NATs and cellular networks.
 */
export function getIceServers(): IceServerConfig[] {
  const servers: IceServerConfig[] = [...DEFAULT_STUN_SERVERS];

  const turnUrls = [
    ...(env.turnUrl ? [env.turnUrl] : []),
    ...env.turnUrls,
  ];

  if (turnUrls.length > 0 && env.turnUsername && env.turnCredential) {
    servers.push({
      urls: turnUrls.length === 1 ? turnUrls[0] : turnUrls,
      username: env.turnUsername,
      credential: env.turnCredential,
    });
  }

  return servers;
}
