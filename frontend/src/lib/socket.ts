import type {
  ClientToServerEvents,
  ServerToClientEvents,
  SessionJoinResult,
} from '@hypoxy/contracts';
import { io, type Socket } from 'socket.io-client';
import { getAccessToken } from './auth-store';

export type RealtimeSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socket: RealtimeSocket | null = null;

/**
 * The one Socket.IO connection of the app. `auth` is a function, so every connect and
 * reconnect reads the current token instead of the token from the first sign-in.
 */
export function getSocket(): RealtimeSocket {
  socket ??= io({
    path: '/socket.io',
    autoConnect: false,
    transports: ['websocket', 'polling'],
    auth: (callback) => {
      callback({ token: getAccessToken() ?? '' });
    },
  });
  return socket;
}

/** Connects with the current token, or reconnects when the token changed. */
export function connectSocket(): void {
  const client = getSocket();
  if (client.connected) client.disconnect();
  client.connect();
}

export function disconnectSocket(): void {
  socket?.disconnect();
}

const JOIN_TIMEOUT_MS = 5000;

/** Asks the gateway to put this connection in the room of a session. */
export function joinSessionRoom(sessionId: string): Promise<SessionJoinResult> {
  const client = getSocket();
  return new Promise((resolve) => {
    client
      .timeout(JOIN_TIMEOUT_MS)
      .emit('session:join', sessionId, (error: Error | null, result?: SessionJoinResult) => {
        if (error) resolve({ ok: false, error: 'The live connection did not answer.' });
        else resolve(result ?? { ok: false, error: 'No answer from the live connection.' });
      });
  });
}

export function leaveSessionRoom(sessionId: string): void {
  socket?.emit('session:leave', sessionId);
}
