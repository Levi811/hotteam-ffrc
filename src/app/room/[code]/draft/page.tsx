'use client';

import { useState, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  ArrowUpDown,
  Clock,
  Check,
  AlertCircle,
  ChevronRight,
  Trophy,
  Zap,
  Hash,
  Loader2,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useSession } from '@/hooks/useSession';
import { useRoom } from '@/hooks/useRoom';
import { useDraft } from '@/hooks/useDraft';
import { ConnectionBanner } from '@/components/shared/ConnectionBanner';
import { cn, formatWinPercentage, formatEpa, getOrdinal } from '@/lib/utils';
import { toast } from 'sonner';
import type { TeamCache, DraftPick } from '@/types';

type SortField = 'epa' | 'win_pct' | 'team_number';

export default function DraftPage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const { getSessionForRoom } = useSession(code);
  const { players } = useRoom(code);
  const {
    draft,
    picks,
    availableTeams,
    isLoading,
    error,
    makePick,
    isMyTurn,
    timeLeft,
    refetch,
    connectionStatus,
  } = useDraft(code);

  const session = getSessionForRoom(code);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('epa');
  const [confirmTeam, setConfirmTeam] = useState<TeamCache | null>(null);
  const [isPicking, setIsPicking] = useState(false);

  // Build player name lookup
  const playerNames = useMemo(() => {
    const map = new Map<string, string>();
    players.forEach((p) => map.set(p.id, p.display_name));
    return map;
  }, [players]);

  // Build set of drafted team numbers
  const draftedTeamNumbers = useMemo(() => {
    return new Set(picks.map((p) => p.team_number));
  }, [picks]);

  // Filter and sort available teams
  const filteredTeams = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    let filtered = availableTeams.filter(
      (t) => !draftedTeamNumbers.has(t.team_number)
    );

    if (q) {
      filtered = filtered.filter(
        (t) =>
          t.team_number.toString().includes(q) ||
          t.nickname.toLowerCase().includes(q) ||
          (t.city?.toLowerCase().includes(q) ?? false)
      );
    }

    filtered.sort((a, b) => {
      switch (sortField) {
        case 'epa':
          return (b.epa_total ?? -999) - (a.epa_total ?? -999);
        case 'win_pct':
          return b.win_percentage - a.win_percentage;
        case 'team_number':
          return a.team_number - b.team_number;
        default:
          return 0;
      }
    });

    return filtered;
  }, [availableTeams, draftedTeamNumbers, searchQuery, sortField]);

  // Build draft order for sidebar
  const draftOrder = useMemo(() => {
    if (!draft) return [];

    const totalPicks = draft.total_rounds * (draft.draft_order?.length ?? 0);
    const items: Array<{
      pickNumber: number;
      round: number;
      pickInRound: number;
      playerId: string;
      pick?: DraftPick;
      isCurrent: boolean;
    }> = [];

    const playerCount = draft.draft_order?.length ?? 0;

    for (let i = 1; i <= totalPicks; i++) {
      const round = Math.ceil(i / playerCount);
      const pickInRound = ((i - 1) % playerCount);
      // Snake draft: odd rounds go forward, even rounds go backward
      const playerIndex = round % 2 === 1 ? pickInRound : playerCount - 1 - pickInRound;
      const playerId = draft.draft_order?.[playerIndex] ?? '';

      const existingPick = picks.find((p) => p.pick_number === i);
      const isCurrent = i === draft.current_pick_number && draft.status === 'active';

      items.push({
        pickNumber: i,
        round,
        pickInRound: pickInRound + 1,
        playerId,
        pick: existingPick,
        isCurrent,
      });
    }

    return items;
  }, [draft, picks]);

  // Current picker name
  const currentPickerName = draft?.current_player_id
    ? playerNames.get(draft.current_player_id) ?? 'Unknown'
    : '';

  // Timer percentage
  const timerPercent =
    draft && timeLeft !== null
      ? Math.max(0, (timeLeft / draft.timer_seconds) * 100)
      : 100;

  async function handleConfirmPick(): Promise<void> {
    if (!confirmTeam) return;
    setIsPicking(true);
    try {
      await makePick(confirmTeam.team_number);
      toast.success(`Drafted Team ${confirmTeam.team_number} - ${confirmTeam.nickname}!`);
      setConfirmTeam(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to make pick');
    } finally {
      setIsPicking(false);
    }
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="space-y-2">
            {Array.from({ length: 10 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
          <div className="lg:col-span-3 space-y-4">
            <Skeleton className="h-10 w-full" />
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {Array.from({ length: 9 }).map((_, i) => (
                <Skeleton key={i} className="h-28 w-full" />
              ))}
            </div>
          </div>
        </div>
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

  // Draft completed state
  if (draft?.status === 'completed') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
        >
          <Card className="text-center">
            <CardHeader>
              <div className="mx-auto mb-2 flex h-16 w-16 items-center justify-center rounded-full bg-accent/20">
                <Trophy className="h-8 w-8 text-accent" />
              </div>
              <CardTitle className="text-2xl">Draft Complete!</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <p className="text-muted-foreground">
                All teams have been drafted. Check out your roster and start making picks!
              </p>

              {/* Summary of my picks */}
              <div className="space-y-2">
                <h3 className="text-sm font-medium text-muted-foreground">Your Drafted Teams</h3>
                <div className="flex flex-wrap gap-2 justify-center">
                  {picks
                    .filter((p) => p.player_id === session?.playerId)
                    .map((pick) => {
                      const team = availableTeams.find(
                        (t) => t.team_number === pick.team_number
                      ) ?? null;
                      return (
                        <Badge
                          key={pick.id}
                          variant="outline"
                          className="text-sm py-1 px-3"
                        >
                          {pick.team_number}
                          {team ? ` - ${team.nickname}` : ''}
                        </Badge>
                      );
                    })}
                </div>
              </div>

              <Button
                onClick={() => router.push(`/room/${code}/picks`)}
                className="gap-2"
              >
                Go to Weekly Picks
                <ChevronRight className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  // No draft yet / pending
  if (!draft || draft.status === 'pending') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <Card className="text-center">
          <CardContent className="py-12">
            <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Waiting for Draft to Start</h2>
            <p className="text-muted-foreground">
              The room owner will start the draft once everyone is ready.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-4">
      <ConnectionBanner status={connectionStatus} />

      {/* Your Turn Banner */}
      <AnimatePresence>
        {isMyTurn && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="mb-4 rounded-lg border border-frc-blue bg-gradient-to-r from-frc-blue/15 via-frc-blue/10 to-frc-red/15 p-3 text-center"
          >
            <p className="text-lg font-bold text-primary">
              It&apos;s your turn to pick!
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Left Sidebar: Draft Order */}
        <div className="lg:col-span-1">
          <Card className="sticky top-[4.5rem]">
            <CardHeader className="py-3 px-4">
              <CardTitle className="text-sm">Draft Order</CardTitle>
            </CardHeader>
            <ScrollArea className="h-[calc(100vh-16rem)]">
              <div className="px-2 pb-2 space-y-0.5">
                {draftOrder.map((item) => {
                  const playerName = playerNames.get(item.playerId) ?? '???';
                  const isMe = item.playerId === session?.playerId;

                  return (
                    <div
                      key={item.pickNumber}
                      className={cn(
                        'flex items-center gap-2 rounded-md px-2 py-1.5 text-xs transition-colors',
                        item.isCurrent &&
                          'bg-primary/10 border border-primary/50 animate-pulse',
                        item.pick && !item.isCurrent && 'opacity-60',
                        !item.pick && !item.isCurrent && 'opacity-80'
                      )}
                    >
                      <span className="w-6 text-center font-mono text-muted-foreground">
                        {item.pickNumber}
                      </span>
                      <div className="flex-1 min-w-0">
                        <span
                          className={cn(
                            'block truncate',
                            isMe && 'font-semibold text-primary'
                          )}
                        >
                          {playerName}
                        </span>
                        {item.pick && (
                          <span className="text-muted-foreground truncate block">
                            Team {item.pick.team_number}
                          </span>
                        )}
                      </div>
                      {item.pick && (
                        <Check className="h-3 w-3 text-frc-green shrink-0" />
                      )}
                      {item.isCurrent && !item.pick && (
                        <ChevronRight className="h-3 w-3 text-primary shrink-0" />
                      )}
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          </Card>
        </div>

        {/* Main Content: Available Teams */}
        <div className="lg:col-span-3 space-y-4">
          {/* Search & Sort Bar */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by team number or name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="flex gap-1">
              <Button
                variant={sortField === 'epa' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setSortField('epa')}
                className={cn('gap-1 text-xs', sortField === 'epa' && 'bg-frc-blue/20 text-frc-blue border-frc-blue/30 hover:bg-frc-blue/30')}
              >
                <Zap className="h-3 w-3" />
                EPA
              </Button>
              <Button
                variant={sortField === 'win_pct' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setSortField('win_pct')}
                className={cn('gap-1 text-xs', sortField === 'win_pct' && 'bg-frc-red/20 text-frc-red border-frc-red/30 hover:bg-frc-red/30')}
              >
                <Trophy className="h-3 w-3" />
                Win%
              </Button>
              <Button
                variant={sortField === 'team_number' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setSortField('team_number')}
                className={cn('gap-1 text-xs', sortField === 'team_number' && 'bg-frc-amber/20 text-frc-amber border-frc-amber/30 hover:bg-frc-amber/30')}
              >
                <Hash className="h-3 w-3" />
                Team#
              </Button>
            </div>
          </div>

          {/* Teams Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            <AnimatePresence mode="popLayout">
              {filteredTeams.map((team) => (
                <motion.div
                  key={team.team_number}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.15 }}
                >
                  <Card
                    className={cn(
                      'cursor-pointer transition-all hover:border-primary/50 hover:shadow-md hover:shadow-primary/5',
                      !isMyTurn && 'opacity-60 cursor-not-allowed'
                    )}
                    onClick={() => {
                      if (isMyTurn) setConfirmTeam(team);
                    }}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <p className="font-mono text-lg font-bold text-accent">
                            {team.team_number}
                          </p>
                          <p className="text-sm font-medium truncate max-w-[180px]">
                            {team.nickname}
                          </p>
                        </div>
                      </div>

                      {team.city && (
                        <p className="text-xs text-muted-foreground mb-3 truncate">
                          {team.city}
                          {team.state_prov ? `, ${team.state_prov}` : ''}
                        </p>
                      )}

                      <div className="flex items-center gap-3 text-xs">
                        <div className="flex items-center gap-1">
                          <Trophy className="h-3 w-3 text-muted-foreground" />
                          <span className="text-muted-foreground">Win%:</span>
                          <span className="font-medium">
                            {formatWinPercentage(team.win_percentage)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Zap className="h-3 w-3 text-muted-foreground" />
                          <span className="text-muted-foreground">EPA:</span>
                          <span className="font-medium">{formatEpa(team.epa_total)}</span>
                        </div>
                      </div>

                      <p className="text-xs text-muted-foreground mt-1">
                        {team.event_wins}W - {team.event_losses}L
                        {team.event_ties > 0 ? ` - ${team.event_ties}T` : ''}
                      </p>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {filteredTeams.length === 0 && (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                {searchQuery
                  ? 'No teams match your search.'
                  : 'No available teams remaining.'}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Bottom Timer Bar */}
      <div className="fixed bottom-0 left-0 right-0 border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 z-50">
        <div className="mx-auto max-w-7xl px-4 py-3">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 flex-1">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">
                {draft?.current_round
                  ? `Round ${draft.current_round}, Pick ${draft.current_pick_number}`
                  : 'Draft'}
              </span>
              <span className="text-sm text-muted-foreground">-</span>
              <span
                className={cn(
                  'text-sm font-medium',
                  isMyTurn ? 'text-primary' : 'text-foreground'
                )}
              >
                {isMyTurn ? 'Your Turn!' : `${currentPickerName}'s turn`}
              </span>
            </div>

            <div className="flex items-center gap-3 min-w-[200px]">
              <Progress
                value={timerPercent}
                className={cn(
                  'h-2 flex-1',
                  timerPercent < 25
                    ? '[&>div]:bg-frc-red'
                    : '[&>div]:bg-frc-blue'
                )}
              />
              <span
                className={cn(
                  'font-mono text-lg font-bold min-w-[3ch] text-right',
                  timeLeft !== null && timeLeft <= 10
                    ? 'text-destructive'
                    : timeLeft !== null && timeLeft <= 30
                    ? 'text-accent'
                    : 'text-foreground'
                )}
              >
                {timeLeft ?? '--'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Spacer for bottom bar */}
      <div className="h-16" />

      {/* Confirmation Dialog */}
      <Dialog open={!!confirmTeam} onOpenChange={() => setConfirmTeam(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Draft Pick</DialogTitle>
            <DialogDescription>
              Are you sure you want to draft this team?
            </DialogDescription>
          </DialogHeader>

          {confirmTeam && (
            <div className="rounded-lg border border-border p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-accent/20 font-mono text-lg font-bold text-accent">
                  {confirmTeam.team_number}
                </div>
                <div>
                  <p className="font-semibold">{confirmTeam.nickname}</p>
                  <p className="text-sm text-muted-foreground">
                    {confirmTeam.city}
                    {confirmTeam.state_prov ? `, ${confirmTeam.state_prov}` : ''}
                  </p>
                  <div className="flex gap-3 mt-1 text-xs text-muted-foreground">
                    <span>EPA: {formatEpa(confirmTeam.epa_total)}</span>
                    <span>Win%: {formatWinPercentage(confirmTeam.win_percentage)}</span>
                    <span>
                      {confirmTeam.event_wins}W-{confirmTeam.event_losses}L
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setConfirmTeam(null)}
              disabled={isPicking}
            >
              Cancel
            </Button>
            <Button onClick={handleConfirmPick} disabled={isPicking} className="gap-2">
              {isPicking ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Drafting...
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  Confirm Pick
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
