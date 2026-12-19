import type { MeasurementDto } from '@hypoxy/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useSocketConnected, useSocketEvent } from '@/hooks/use-realtime';
import { queryKeys } from '@/lib/query-keys';
import { joinSessionRoom, leaveSessionRoom } from '@/lib/socket';
import { mergeMeasurement } from './measurements';

interface SessionStream {
  connected: boolean;
  joinError: string | null;
}

/**
 * Follows a live session: joins its room (again after every reconnect) and adds new
 * readings to the cached list, so the chart and the tiles update without a refetch.
 */
export function useSessionStream(sessionId: string, live: boolean): SessionStream {
  const queryClient = useQueryClient();
  const connected = useSocketConnected();
  const [joinError, setJoinError] = useState<string | null>(null);

  useEffect(() => {
    if (!live || !connected) return;
    let cancelled = false;
    void joinSessionRoom(sessionId).then((result) => {
      if (cancelled) return;
      setJoinError(result.ok ? null : (result.error ?? 'Could not follow this session live.'));
      // Readings may have arrived while the connection was down.
      if (result.ok)
        void queryClient.invalidateQueries({ queryKey: queryKeys.measurements(sessionId) });
    });
    return () => {
      cancelled = true;
      leaveSessionRoom(sessionId);
    };
  }, [sessionId, live, connected, queryClient]);

  useSocketEvent('measurement:new', (measurement) => {
    if (measurement.sessionId !== sessionId) return;
    queryClient.setQueryData<MeasurementDto[]>(queryKeys.measurements(sessionId), (current) =>
      mergeMeasurement(current ?? [], measurement),
    );
  });

  return { connected, joinError: live ? joinError : null };
}
