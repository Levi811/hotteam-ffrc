'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Target,
  Check,
  Lock,
  Loader2,
  AlertCircle,
  ChevronDown,
  Trophy,
  Zap,
  Calendar,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useSession } from '@/hooks/useSession';
import { useTeams } from '@/hooks/useTeams';
import { cn, formatWinPercentage, formatEpa } from '@/lib/utils';
import { toast } from 'sonner';
import type { TeamCache, WeeklyPick } from '@/types';

export default function PicksPage() {
  const { code } = useParams<{ code: string }>();
  const { apiFetch, getSessionForRoom } = useSession(code);
  const { myTeams: playerTeams, teams: allTeams } = useTeams(code);
  const session = getSessionForRoom(code);

  const [selectedWeek, setSelectedWeek] = useState(1);
  const [selectedTeams, setSelectedTeams] = useState<Set<number>>(new Set());
  const [weeklyPick, setWeeklyPick] = useState<WeeklyPick | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Generate week options (8 weeks default, will be used for the selector)
  const weeks = useMemo(() =>
    Array.from({ length: 8 }, (_, i) => ({
      week_number: i + 1,
      label: `Week ${i + 1}`,
    })),
  []);

  // Build lookup from team number to TeamCache
  const teamLookup = useMemo(() => {
    const map = new Map<number, TeamCache>();
    allTeams.forEach((t) => map.set(t.team_number, t));
    return map;
  }, [allTeams]);

  // Get my roster team numbers
  const myTeamNumbers = useMemo(() => {
    return playerTeams.map((pt) => pt.team_number);
  }, [playerTeams]);

  const fetchPicks = useCallback(async () => {
    try {
      setIsLoading(true);
      const picksRes = await apiFetch<{ success: boolean; data: WeeklyPick[] }>(
        `/api/rooms/${code}/picks?week=${selectedWeek}`
      );
      // API returns array; extract the first element (or null)
      const pick = picksRes.data?.[0] ?? null;
      setWeeklyPick(pick);
      // Pre-select previously submitted picks
      if (pick?.team_numbers) {
        setSelectedTeams(new Set(pick.team_numbers));
      } else {
        setSelectedTeams(new Set());
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load picks');
    } finally {
      setIsLoading(false);
    }
  }, [apiFetch, code, selectedWeek]);

  useEffect(() => {
    if (session?.token) {
      fetchPicks();
    }
  }, [fetchPicks, session?.token]);

  function toggleTeam(teamNumber: number): void {
    if (weeklyPick?.locked) return;

    setSelectedTeams((prev) => {
      const next = new Set(prev);
      if (next.has(teamNumber)) {
        next.delete(teamNumber);
      } else if (next.size < 2) {
        next.add(teamNumber);
      }
      return next;
    });
  }

  async function handleSubmitPicks(): Promise<void> {
    if (selectedTeams.size !== 2) return;
    setIsSubmitting(true);
    try {
      await apiFetch(`/api/rooms/${code}/picks`, {
        method: 'POST',
        body: JSON.stringify({
          weekNumber: selectedWeek,
          teamNumbers: Array.from(selectedTeams),
        }),
      });
      toast.success('Picks submitted!');
      fetchPicks();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit picks');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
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
            <Button variant="outline" size="sm" onClick={fetchPicks} className="ml-auto">
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isLocked = weeklyPick?.locked ?? false;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-2">
          <Target className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Weekly Picks</h2>
        </div>

        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-muted-foreground" />
          <Select
            value={selectedWeek.toString()}
            onValueChange={(val) => setSelectedWeek(parseInt(val, 10))}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Select week" />
            </SelectTrigger>
            <SelectContent>
              {weeks.map((w) => (
                <SelectItem key={w.week_number} value={w.week_number.toString()}>
                  {w.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Status Banner */}
      {isLocked && (
        <Card className="border-accent/30 bg-accent/5">
          <CardContent className="flex items-center gap-2 py-3">
            <Lock className="h-4 w-4 text-accent" />
            <p className="text-sm text-accent">
              Picks are locked for this week. You cannot make changes.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Selection Info */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Select <span className="font-medium text-foreground">2 teams</span> from your roster
        </p>
        <Badge
          variant={selectedTeams.size === 2 ? 'default' : 'outline'}
          className={cn(
            'text-sm',
            selectedTeams.size === 2
              ? 'bg-frc-green text-white'
              : 'text-frc-blue border-frc-blue/30'
          )}
        >
          {selectedTeams.size} / 2 selected
        </Badge>
      </div>

      {/* Team Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {myTeamNumbers.map((teamNum) => {
          const team = teamLookup.get(teamNum);
          const isSelected = selectedTeams.has(teamNum);

          return (
            <motion.div key={teamNum} layout>
              <Card
                className={cn(
                  'cursor-pointer transition-all',
                  isSelected && 'border-primary bg-primary/5 ring-1 ring-primary/30',
                  !isSelected && 'hover:border-border/80',
                  isLocked && 'cursor-not-allowed opacity-70'
                )}
                onClick={() => toggleTeam(teamNum)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-mono text-lg font-bold text-accent">
                        {teamNum}
                      </p>
                      <p className="text-sm font-medium truncate max-w-[160px]">
                        {team?.nickname ?? 'Unknown Team'}
                      </p>
                    </div>
                    <AnimatePresence>
                      {isSelected && (
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          exit={{ scale: 0 }}
                          className="flex h-6 w-6 items-center justify-center rounded-full bg-primary"
                        >
                          <Check className="h-4 w-4 text-primary-foreground" />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {team && (
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Trophy className="h-3 w-3" />
                        {formatWinPercentage(team.win_percentage)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Zap className="h-3 w-3" />
                        {formatEpa(team.epa_total)}
                      </span>
                      <span>
                        {team.event_wins}W-{team.event_losses}L
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          );
        })}
      </div>

      {myTeamNumbers.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <Target className="h-8 w-8 mx-auto mb-3 opacity-50" />
            <p>You don&apos;t have any teams on your roster yet.</p>
            <p className="text-xs mt-1">Complete the draft to get your teams.</p>
          </CardContent>
        </Card>
      )}

      {/* Submit Button */}
      {!isLocked && myTeamNumbers.length > 0 && (
        <div className="flex justify-end">
          <Button
            onClick={handleSubmitPicks}
            disabled={selectedTeams.size !== 2 || isSubmitting}
            className="gap-2"
            size="lg"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Submitting...
              </>
            ) : (
              <>
                <Check className="h-4 w-4" />
                Submit Picks
              </>
            )}
          </Button>
        </div>
      )}

      {/* Past Picks Section */}
      {weeklyPick && weeklyPick.locked && (
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <Lock className="h-3 w-3" />
            Submitted Picks
          </h3>
          <div className="flex gap-3">
            {weeklyPick.team_numbers.map((num) => {
              const team = teamLookup.get(num);
              return (
                <Badge
                  key={num}
                  variant="outline"
                  className="py-2 px-4 text-sm"
                >
                  Team {num}
                  {team ? ` - ${team.nickname}` : ''}
                </Badge>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
