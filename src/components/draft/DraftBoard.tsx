'use client';

import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { TeamBadge } from '@/components/shared/TeamBadge';
import { PlayerAvatar } from '@/components/shared/PlayerAvatar';
import { cn } from '@/lib/utils';
import type { Draft, DraftPick } from '@/types/draft';
import type { PlayerPublic } from '@/types/player';
import type { TeamCache } from '@/types/team';

interface DraftBoardProps {
  draft: Draft;
  picks: DraftPick[];
  players: PlayerPublic[];
  teams: TeamCache[];
  currentPlayerId: string;
}

export function DraftBoard({ draft, picks, players, teams, currentPlayerId }: DraftBoardProps) {
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const teamMap = new Map(teams.map((t) => [t.team_number, t]));
  const picksByNumber = new Map(picks.map((p) => [p.pick_number, p]));

  const totalPicks = draft.draft_order.length * draft.total_rounds;

  return (
    <ScrollArea className="h-[calc(100vh-200px)]">
      <div className="space-y-1 p-2">
        {Array.from({ length: totalPicks }, (_, i) => {
          const pickNumber = i + 1;
          const round = Math.ceil(pickNumber / draft.draft_order.length);
          const posInRound = ((pickNumber - 1) % draft.draft_order.length);
          const isReversed = round % 2 === 0;
          const orderIndex = isReversed
            ? draft.draft_order.length - 1 - posInRound
            : posInRound;
          const playerId = draft.draft_order[orderIndex];
          const player = playerMap.get(playerId);
          const pick = picksByNumber.get(pickNumber);
          const team = pick ? teamMap.get(pick.team_number) : undefined;
          const isCurrent = pickNumber === draft.current_pick_number && draft.status === 'active';
          const isMe = playerId === currentPlayerId;

          return (
            <div
              key={pickNumber}
              className={cn(
                'flex items-center gap-2 rounded-md px-3 py-2 text-sm',
                isCurrent && 'bg-frc-blue/20 ring-1 ring-frc-blue animate-pulse',
                pick && 'bg-muted/50',
                !pick && !isCurrent && 'opacity-60'
              )}
            >
              <span className="text-xs text-muted-foreground w-8 shrink-0">
                {round}.{posInRound + 1}
              </span>
              <PlayerAvatar
                displayName={player?.display_name ?? 'Unknown'}
                size="sm"
              />
              <span className={cn('flex-1 truncate', isMe && 'text-frc-blue font-medium')}>
                {player?.display_name ?? 'Unknown'}
              </span>
              {pick && team ? (
                <TeamBadge teamNumber={pick.team_number} nickname={team.nickname} size="sm" />
              ) : pick ? (
                <TeamBadge teamNumber={pick.team_number} size="sm" />
              ) : isCurrent ? (
                <Badge variant="outline" className="text-frc-amber border-frc-amber/50 text-xs">
                  Picking...
                </Badge>
              ) : null}
            </div>
          );
        })}
      </div>
    </ScrollArea>
  );
}
