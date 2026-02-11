'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { RealtimeChannel } from '@supabase/supabase-js';

type ConnectionStatus = 'connecting' | 'connected' | 'disconnected';

interface UseRealtimeChannelOptions {
  channelName: string;
  onBroadcast?: (event: string, payload: Record<string, unknown>) => void;
  onPresenceSync?: (state: Record<string, unknown[]>) => void;
  onPostgresChanges?: (payload: {
    eventType: 'INSERT' | 'UPDATE' | 'DELETE';
    new: Record<string, unknown>;
    old: Record<string, unknown>;
    table: string;
  }) => void;
  postgresChangesFilter?: {
    event: 'INSERT' | 'UPDATE' | 'DELETE' | '*';
    schema: string;
    table: string;
    filter?: string;
  };
  enabled?: boolean;
}

export function useRealtimeChannel({
  channelName,
  onBroadcast,
  onPresenceSync,
  onPostgresChanges,
  postgresChangesFilter,
  enabled = true,
}: UseRealtimeChannelOptions) {
  const channelRef = useRef<RealtimeChannel | null>(null);
  const supabase = createClient();
  const [status, setStatus] = useState<ConnectionStatus>('connecting');

  useEffect(() => {
    if (!enabled || !channelName) return;

    const channel = supabase.channel(channelName);

    if (onBroadcast) {
      channel.on('broadcast', { event: '*' }, (payload) => {
        onBroadcast(payload.event, payload.payload as Record<string, unknown>);
      });
    }

    if (onPresenceSync) {
      channel.on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        onPresenceSync(state as Record<string, unknown[]>);
      });
    }

    if (onPostgresChanges && postgresChangesFilter) {
      channel.on(
        'postgres_changes' as 'system',
        postgresChangesFilter as Record<string, string>,
        (payload: Record<string, unknown>) => {
          onPostgresChanges({
            eventType: payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE',
            new: (payload.new as Record<string, unknown>) ?? {},
            old: (payload.old as Record<string, unknown>) ?? {},
            table: payload.table as string,
          });
        }
      );
    }

    channel.subscribe((subscriptionStatus) => {
      if (subscriptionStatus === 'SUBSCRIBED') {
        setStatus('connected');
      } else if (subscriptionStatus === 'CHANNEL_ERROR' || subscriptionStatus === 'TIMED_OUT') {
        setStatus('disconnected');
      } else {
        setStatus('connecting');
      }
    });
    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
      channelRef.current = null;
      setStatus('disconnected');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelName, enabled]);

  const broadcast = useCallback(
    async (event: string, payload: Record<string, unknown>) => {
      if (channelRef.current) {
        await channelRef.current.send({
          type: 'broadcast',
          event,
          payload,
        });
      }
    },
    []
  );

  const trackPresence = useCallback(
    async (presenceState: Record<string, unknown>) => {
      if (channelRef.current) {
        await channelRef.current.track(presenceState);
      }
    },
    []
  );

  return { broadcast, trackPresence, channel: channelRef, status };
}
