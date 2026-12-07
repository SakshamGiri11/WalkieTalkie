import type { CreateRoomResponse, RoomInfoResponse } from '../types';

const rawApiBase = (import.meta.env.VITE_API_URL as string | undefined) || '';
export const API_BASE_URL = rawApiBase.replace(/\/+$/, '');

export const SOCKET_URL =
  ((import.meta.env.VITE_SOCKET_URL as string | undefined) || API_BASE_URL || window.location.origin).replace(
    /\/+$/,
    '',
  );

export function normalizeChannelCodeInput(input: string): string {
  const trimmed = input.trim();
  const callMatch = trimmed.match(/\/call\/([^/?#]+)/i);
  const rawSegment = callMatch ? callMatch[1] : trimmed;
  const cleaned = rawSegment.toUpperCase().replace(/[^A-Z0-9]/g, '');

  if (!cleaned) return '';
  if (cleaned.startsWith('WT') && cleaned.length === 6) {
    return `WT-${cleaned.slice(2)}`;
  }
  if (cleaned.length === 4) {
    return `WT-${cleaned}`;
  }
  if (cleaned.startsWith('WT') && cleaned.length > 2) {
    return `WT-${cleaned.slice(2, 6)}`;
  }
  return `WT-${cleaned.slice(0, 4)}`;
}

export function isValidChannelCodeFormat(code: string): boolean {
  return /^WT-[A-Z0-9]{4}$/.test(code);
}

export async function createChannel(preferredCode?: string): Promise<CreateRoomResponse> {
  const res = await fetch(`${API_BASE_URL}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(preferredCode ? { code: preferredCode } : {}),
  });
  if (!res.ok) {
    throw new Error('Failed to create channel');
  }
  return (await res.json()) as CreateRoomResponse;
}

export async function fetchChannelInfo(code: string): Promise<RoomInfoResponse> {
  const normalized = normalizeChannelCodeInput(code);
  const res = await fetch(`${API_BASE_URL}/api/rooms/${encodeURIComponent(normalized)}`);
  if (!res.ok) {
    throw new Error('Invalid channel code');
  }
  return (await res.json()) as RoomInfoResponse;
}
