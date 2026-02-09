'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from './useSession';
import type { TeamCache, PlayerTeam } from '@/types/team';

interface UseTeamsReturn {
  teams: TeamCache[];
  myTeams: PlayerTeam[];
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useTeams(roomCode: string, seasonYear?: number): UseTeamsReturn {
  const { apiFetch } = useSession(roomCode);
  const [teams, setTeams] = useState<TeamCache[]>([]);
  const [myTeams, setMyTeams] = useState<PlayerTeam[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTeams = useCallback(async () => {
    try {
      setIsLoading(true);
      const yearParam = seasonYear ? `?year=${seasonYear}` : '';
      const [teamsData, myTeamsData] = await Promise.all([
        apiFetch<{ success: boolean; data: TeamCache[] }>(
          `/api/teams${yearParam}`
        ),
        apiFetch<{ success: boolean; data: Array<{ team_number: number; player_id: string; room_id: string; acquired_via: string }> }>(
          `/api/rooms/${roomCode}/my-teams`
        ).catch(() => ({ data: [] as PlayerTeam[] })),
      ]);
      setTeams(teamsData.data);
      setMyTeams(myTeamsData.data as PlayerTeam[]);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load teams');
    } finally {
      setIsLoading(false);
    }
  }, [apiFetch, seasonYear, roomCode]);

  useEffect(() => {
    fetchTeams();
  }, [fetchTeams]);

  return { teams, myTeams, isLoading, error, refetch: fetchTeams };
}
