import type { ServerToClientEvents } from '@hypoxy/contracts';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { connectSocket, disconnectSocket, getSocket } from '@/lib/socket';

/** Keeps the live connection open while signed in, and reconnects when the token changes. */
export function useRealtimeConnection(token: string | null): void {
  useEffect(() => {
    if (!token) return;
    connectSocket();
    return () => {
      disconnectSocket();
    };
  }, [token]);
}

type EventName = keyof ServerToClientEvents;
type Payload<E extends EventName> = Parameters<ServerToClientEvents[E]>[0];

/** Calls `handler` for every `event` from the server. The newest handler is always used. */
export function useSocketEvent<E extends EventName>(
  event: E,
  handler: (payload: Payload<E>) => void,
): void {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    const socket = getSocket();
    const listener = (payload: Payload<E>): void => {
      handlerRef.current(payload);
    };
    // The listener matches ServerToClientEvents[E]; TypeScript cannot follow the generic.
    const typed = listener as unknown as ServerToClientEvents[E];
    socket.on(event, typed as never);
    return () => {
      socket.off(event, typed as never);
    };
  }, [event]);
}

function subscribeStatus(listener: () => void): () => void {
  const socket = getSocket();
  socket.on('connect', listener);
  socket.on('disconnect', listener);
  socket.io.on('reconnect_attempt', listener);
  return () => {
    socket.off('connect', listener);
    socket.off('disconnect', listener);
    socket.io.off('reconnect_attempt', listener);
  };
}

function getConnected(): boolean {
  return getSocket().connected;
}

/** True while the live connection is up. */
export function useSocketConnected(): boolean {
  return useSyncExternalStore(subscribeStatus, getConnected, getConnected);
}
