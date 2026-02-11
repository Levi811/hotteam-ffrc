'use client';

import { useState, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Swords,
  Trophy,
  Calendar,
  AlertCircle,
  Crown,
  Minus,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useSession } from '@/hooks/useSession';
import { useRoom } from '@/hooks/useRoom';
import { useMatches } from '@/hooks/useMatches';
import { cn, getOrdinal } from '@/lib/utils';
import type { Match, Standing, PlayerPublic } from '@/types';

export default function MatchesPage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const { getSessionForRoom } = useSession(code);
  const { players } = useRoom(code);
  const [selectedWeek, setSelectedWeek] = useState<number | undefined>(undefined);
  const { matches, standings, isLoading, error, refetch } = useMatches(code, selectedWeek);

  const session = getSessionForRoom(code);

  // Player name lookup
  const playerNameMap = useMemo(() => {
    const map = new Map<string, string>();
    players.forEach((p) => map.set(p.id, p.display_name));
    return map;
  }, [players]);

  // Available weeks from matches
  const availableWeeks = useMemo(() => {
    const weekSet = new Set<number>();
    matches.forEach((m) => weekSet.add(m.week_number));
    return Array.from(weekSet).sort((a, b) => a - b);
  }, [matches]);

  // Filtered matches by selected week
  const filteredMatches = useMemo(() => {
    if (selectedWeek === undefined) return matches;
    return matches.filter((m) => m.week_number === selectedWeek);
  }, [matches, selectedWeek]);

  // Sorted standings
  const sortedStandings = useMemo(() => {
    return [...standings].sort((a, b) => {
      if (a.wins !== b.wins) return b.wins - a.wins;
      return b.total_score - a.total_score;
    });
  }, [standings]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-8 w-full" />
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <Card className="border-destructive/50">
          <CardContent className="flex items-center gap-3 py-6">
            <AlertCircle className="h-5 w-5 text-destructive" />
            <p className="text-destructive">{error}</p>
            <Button variant="outline" size="sm" onClick={refetch} className="ml-auto">
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <div className="flex items-center gap-2">
        <Swords className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold">Matches & Standings</h2>
      </div>

      <Tabs defaultValue="schedule">
        <TabsList>
          <TabsTrigger value="schedule" className="gap-1.5 data-[state=active]:text-frc-blue">
            <Calendar className="h-4 w-4" />
            Schedule
          </TabsTrigger>
          <TabsTrigger value="standings" className="gap-1.5 data-[state=active]:text-frc-red">
            <Trophy className="h-4 w-4" />
            Standings
          </TabsTrigger>
        </TabsList>

        {/* Schedule Tab */}
        <TabsContent value="schedule" className="space-y-4 mt-4">
          {/* Week Selector */}
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <Select
              value={selectedWeek?.toString() ?? 'all'}
              onValueChange={(val) =>
                setSelectedWeek(val === 'all' ? undefined : parseInt(val, 10))
              }
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="All weeks" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Weeks</SelectItem>
                {availableWeeks.map((w) => (
                  <SelectItem key={w} value={w.toString()}>
                    Week {w}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Match Cards */}
          <div className="space-y-3">
            {filteredMatches.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  <Swords className="h-8 w-8 mx-auto mb-3 opacity-50" />
                  <p>No matches scheduled yet.</p>
                </CardContent>
              </Card>
            ) : (
              filteredMatches.map((match) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  playerNameMap={playerNameMap}
                  currentPlayerId={session?.playerId ?? ''}
                />
              ))
            )}
          </div>
        </TabsContent>

        {/* Standings Tab */}
        <TabsContent value="standings" className="mt-4">
          {sortedStandings.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <Trophy className="h-8 w-8 mx-auto mb-3 opacity-50" />
                <p>No standings data yet.</p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">Rank</TableHead>
                    <TableHead>Player</TableHead>
                    <TableHead className="text-center">W</TableHead>
                    <TableHead className="text-center">L</TableHead>
                    <TableHead className="text-center">D</TableHead>
                    <TableHead className="text-right">Score</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedStandings.map((standing, index) => {
                    const isMe = standing.player_id === session?.playerId;
                    const rank = index + 1;

                    return (
                      <TableRow
                        key={standing.player_id}
                        className={cn(
                          'cursor-pointer hover:bg-muted/50 transition-colors',
                          isMe && 'bg-primary/5'
                        )}
                        onClick={() =>
                          router.push(`/room/${code}/player/${standing.player_id}`)
                        }
                      >
                        <TableCell className="font-mono">
                          <div className="flex items-center gap-1">
                            {rank <= 3 && (
                              <Crown
                                className={cn(
                                  'h-3 w-3',
                                  rank === 1 && 'text-accent',
                                  rank === 2 && 'text-muted-foreground',
                                  rank === 3 && 'text-orange-700'
                                )}
                              />
                            )}
                            {rank}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className={cn('font-medium', isMe && 'text-primary')}>
                              {standing.display_name}
                            </span>
                            {isMe && (
                              <Badge variant="outline" className="text-xs">
                                You
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-center font-medium text-frc-green">
                          {standing.wins}
                        </TableCell>
                        <TableCell className="text-center font-medium text-destructive">
                          {standing.losses}
                        </TableCell>
                        <TableCell className="text-center font-medium text-muted-foreground">
                          {standing.draws}
                        </TableCell>
                        <TableCell className="text-right font-mono font-medium">
                          {standing.total_score.toFixed(1)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ---------- Match Card Sub-Component ---------- */

interface MatchCardProps {
  match: Match;
  playerNameMap: Map<string, string>;
  currentPlayerId: string;
}

function MatchCard({ match, playerNameMap, currentPlayerId }: MatchCardProps) {
  const p1Name = playerNameMap.get(match.player1_id) ?? 'Unknown';
  const p2Name = match.player2_id
    ? playerNameMap.get(match.player2_id) ?? 'Unknown'
    : 'BYE';

  const isScored = match.status === 'scored' || match.status === 'final';
  const isMyMatch =
    match.player1_id === currentPlayerId || match.player2_id === currentPlayerId;

  const p1Won = isScored && match.winner_id === match.player1_id;
  const p2Won = isScored && match.winner_id === match.player2_id;
  const isDraw = isScored && match.winner_id === null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
    >
      <Card className={cn(isMyMatch && 'border-primary/30')}>
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-2">
            <Badge variant="outline" className="text-xs">
              Week {match.week_number}
            </Badge>
            <Badge
              variant={isScored ? 'secondary' : 'outline'}
              className="text-xs"
            >
              {match.status === 'final'
                ? 'Final'
                : match.status === 'scored'
                ? 'Scored'
                : match.status === 'picks_locked'
                ? 'In Progress'
                : 'Scheduled'}
            </Badge>
          </div>

          <div className="flex items-center gap-4">
            {/* Player 1 — Blue alliance side */}
            <div className={cn('flex-1 text-left border-l-2 border-frc-blue/40 pl-3', p1Won && 'text-frc-green')}>
              <p className={cn('font-medium', p1Won && 'font-bold')}>
                {p1Name}
                {match.player1_id === currentPlayerId && (
                  <span className="text-xs text-primary ml-1">(You)</span>
                )}
              </p>
              {match.player1_team_numbers.length > 0 && (
                <div className="flex gap-1 mt-1 flex-wrap">
                  {match.player1_team_numbers.map((num) => (
                    <Badge key={num} variant="outline" className="text-xs font-mono">
                      {num}
                    </Badge>
                  ))}
                </div>
              )}
              {isScored && match.player1_score !== null && (
                <p className="text-lg font-bold font-mono mt-1">
                  {match.player1_score.toFixed(1)}
                </p>
              )}
            </div>

            {/* VS */}
            <div className="flex flex-col items-center gap-1 shrink-0">
              {isScored ? (
                isDraw ? (
                  <Badge className="bg-muted text-muted-foreground">DRAW</Badge>
                ) : (
                  <Minus className="h-4 w-4 text-muted-foreground" />
                )
              ) : (
                <span className="text-xs font-bold text-muted-foreground">VS</span>
              )}
            </div>

            {/* Player 2 — Red alliance side */}
            <div className={cn('flex-1 text-right border-r-2 border-frc-red/40 pr-3', p2Won && 'text-frc-green')}>
              <p className={cn('font-medium', p2Won && 'font-bold')}>
                {p2Name}
                {match.player2_id === currentPlayerId && (
                  <span className="text-xs text-primary ml-1">(You)</span>
                )}
              </p>
              {match.player2_team_numbers.length > 0 && (
                <div className="flex gap-1 mt-1 flex-wrap justify-end">
                  {match.player2_team_numbers.map((num) => (
                    <Badge key={num} variant="outline" className="text-xs font-mono">
                      {num}
                    </Badge>
                  ))}
                </div>
              )}
              {isScored && match.player2_score !== null && (
                <p className="text-lg font-bold font-mono mt-1">
                  {match.player2_score.toFixed(1)}
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
