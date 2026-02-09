'use client';

import { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Crown,
  Trophy,
  Zap,
  User,
  BarChart3,
  AlertCircle,
  Hash,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useSession } from '@/hooks/useSession';
import { useRoom } from '@/hooks/useRoom';
import { useTeams } from '@/hooks/useTeams';
import { useMatches } from '@/hooks/useMatches';
import { cn, formatWinPercentage, formatEpa, getOrdinal } from '@/lib/utils';
import type { PlayerPublic, TeamCache, Match } from '@/types';

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export default function PlayerProfilePage() {
  const { code, playerId } = useParams<{ code: string; playerId: string }>();
  const router = useRouter();
  const { getSessionForRoom, apiFetch } = useSession(code);
  const { players } = useRoom(code);
  const { teams: allTeams } = useTeams(code);
  const { matches, standings } = useMatches(code);

  const session = getSessionForRoom(code);

  const [playerRoster, setPlayerRoster] = useState<number[]>([]);
  const [rosterLoading, setRosterLoading] = useState(true);

  // Find the player
  const player = useMemo<PlayerPublic | null>(() => {
    return players.find((p) => p.id === playerId) ?? null;
  }, [players, playerId]);

  // Team lookup
  const teamLookup = useMemo(() => {
    const map = new Map<number, TeamCache>();
    allTeams.forEach((t) => map.set(t.team_number, t));
    return map;
  }, [allTeams]);

  // Player name lookup
  const playerNameMap = useMemo(() => {
    const map = new Map<string, string>();
    players.forEach((p) => map.set(p.id, p.display_name));
    return map;
  }, [players]);

  // Player's matches
  const playerMatches = useMemo(() => {
    return matches.filter(
      (m) => m.player1_id === playerId || m.player2_id === playerId
    );
  }, [matches, playerId]);

  // Player standing
  const playerStanding = useMemo(() => {
    return standings.find((s) => s.player_id === playerId) ?? null;
  }, [standings, playerId]);

  // Rank among standings
  const playerRank = useMemo(() => {
    const sorted = [...standings].sort((a, b) => {
      if (a.wins !== b.wins) return b.wins - a.wins;
      return b.total_score - a.total_score;
    });
    const idx = sorted.findIndex((s) => s.player_id === playerId);
    return idx >= 0 ? idx + 1 : null;
  }, [standings, playerId]);

  // Fetch player's roster
  useEffect(() => {
    async function fetchRoster(): Promise<void> {
      try {
        setRosterLoading(true);
        const res = await apiFetch<{
          success: boolean;
          data: Array<{ team_number: number }>;
        }>(`/api/rooms/${code}/players/${playerId}/teams`);
        setPlayerRoster(res.data?.map((t) => t.team_number) ?? []);
      } catch {
        // Fallback: roster not available
        setPlayerRoster([]);
      } finally {
        setRosterLoading(false);
      }
    }
    if (session?.token) {
      fetchRoster();
    }
  }, [apiFetch, code, playerId, session?.token]);

  const isMe = playerId === session?.playerId;

  if (!player && players.length > 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <Card className="border-destructive/50">
          <CardContent className="flex items-center gap-3 py-6">
            <AlertCircle className="h-5 w-5 text-destructive" />
            <p className="text-destructive">Player not found</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push(`/room/${code}`)}
              className="ml-auto"
            >
              Back to Lobby
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!player) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-3 gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      {/* Back Button */}
      <Button
        variant="ghost"
        size="sm"
        className="gap-2 text-muted-foreground"
        onClick={() => router.back()}
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </Button>

      {/* Player Header Card */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16">
                <AvatarFallback
                  className={cn(
                    'text-lg font-bold',
                    player.is_owner
                      ? 'bg-accent/20 text-accent'
                      : 'bg-muted text-muted-foreground'
                  )}
                >
                  {getInitials(player.display_name)}
                </AvatarFallback>
              </Avatar>

              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h1 className="text-2xl font-bold">{player.display_name}</h1>
                  {isMe && (
                    <Badge variant="outline" className="text-xs">You</Badge>
                  )}
                  {player.is_owner && (
                    <Badge className="bg-accent/20 text-accent border-accent/30 gap-1">
                      <Crown className="h-3 w-3" />
                      Owner
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  {player.draft_position !== null && (
                    <span className="flex items-center gap-1">
                      <Hash className="h-3 w-3" />
                      {getOrdinal(player.draft_position)} pick
                    </span>
                  )}
                  {playerRank !== null && (
                    <span className="flex items-center gap-1">
                      <Trophy className="h-3 w-3" />
                      {getOrdinal(playerRank)} place
                    </span>
                  )}
                </div>
              </div>

              {/* Quick Stats */}
              <div className="hidden sm:flex items-center gap-6">
                <div className="text-center">
                  <p className="text-2xl font-bold text-frc-green">{player.wins}</p>
                  <p className="text-xs text-muted-foreground">Wins</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-destructive">{player.losses}</p>
                  <p className="text-xs text-muted-foreground">Losses</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-muted-foreground">{player.draws}</p>
                  <p className="text-xs text-muted-foreground">Draws</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold font-mono">{player.total_score.toFixed(1)}</p>
                  <p className="text-xs text-muted-foreground">Score</p>
                </div>
              </div>
            </div>

            {/* Mobile stats */}
            <div className="grid grid-cols-4 gap-4 mt-4 sm:hidden">
              <div className="text-center">
                <p className="text-lg font-bold text-frc-green">{player.wins}</p>
                <p className="text-xs text-muted-foreground">Wins</p>
              </div>
              <div className="text-center">
                <p className="text-lg font-bold text-destructive">{player.losses}</p>
                <p className="text-xs text-muted-foreground">Losses</p>
              </div>
              <div className="text-center">
                <p className="text-lg font-bold text-muted-foreground">{player.draws}</p>
                <p className="text-xs text-muted-foreground">Draws</p>
              </div>
              <div className="text-center">
                <p className="text-lg font-bold font-mono">{player.total_score.toFixed(1)}</p>
                <p className="text-xs text-muted-foreground">Score</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Roster Section */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-medium text-muted-foreground">Roster</h2>
        </div>

        {rosterLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        ) : playerRoster.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              <User className="h-6 w-6 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No teams on roster yet.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {playerRoster.map((teamNum) => {
              const team = teamLookup.get(teamNum);
              return (
                <motion.div
                  key={teamNum}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.2 }}
                >
                  <Card>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-1">
                        <p className="font-mono text-lg font-bold text-accent">
                          {teamNum}
                        </p>
                      </div>
                      <p className="text-sm font-medium truncate">
                        {team?.nickname ?? 'Unknown Team'}
                      </p>
                      {team && (
                        <>
                          {team.city && (
                            <p className="text-xs text-muted-foreground truncate">
                              {team.city}
                              {team.state_prov ? `, ${team.state_prov}` : ''}
                            </p>
                          )}
                          <div className="flex items-center gap-3 text-xs text-muted-foreground mt-2">
                            <span className="flex items-center gap-1">
                              <Trophy className="h-3 w-3" />
                              {formatWinPercentage(team.win_percentage)}
                            </span>
                            <span className="flex items-center gap-1">
                              <Zap className="h-3 w-3" />
                              {formatEpa(team.epa_total)}
                            </span>
                          </div>
                        </>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Match History Section */}
      {playerMatches.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-sm font-medium text-muted-foreground">Match History</h2>
          </div>

          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Week</TableHead>
                  <TableHead>Opponent</TableHead>
                  <TableHead className="text-center">Result</TableHead>
                  <TableHead className="text-right">Score</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {playerMatches.map((match) => {
                  const isPlayer1 = match.player1_id === playerId;
                  const opponentId = isPlayer1 ? match.player2_id : match.player1_id;
                  const opponentName = opponentId
                    ? playerNameMap.get(opponentId) ?? 'Unknown'
                    : 'BYE';
                  const myScore = isPlayer1 ? match.player1_score : match.player2_score;
                  const theirScore = isPlayer1 ? match.player2_score : match.player1_score;
                  const isScored = match.status === 'scored' || match.status === 'final';
                  const won = isScored && match.winner_id === playerId;
                  const lost = isScored && match.winner_id !== null && match.winner_id !== playerId;
                  const draw = isScored && match.winner_id === null;

                  return (
                    <TableRow key={match.id}>
                      <TableCell className="font-mono text-muted-foreground">
                        {match.week_number}
                      </TableCell>
                      <TableCell className="font-medium">{opponentName}</TableCell>
                      <TableCell className="text-center">
                        {!isScored ? (
                          <Badge variant="outline" className="text-xs">
                            Pending
                          </Badge>
                        ) : won ? (
                          <Badge className="bg-frc-green text-white text-xs">W</Badge>
                        ) : lost ? (
                          <Badge variant="destructive" className="text-xs">L</Badge>
                        ) : (
                          <Badge variant="outline" className="text-xs">D</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {isScored && myScore !== null && theirScore !== null
                          ? `${myScore.toFixed(1)} - ${theirScore.toFixed(1)}`
                          : '--'}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </div>
      )}
    </div>
  );
}
