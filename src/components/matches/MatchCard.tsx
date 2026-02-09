'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PlayerAvatar } from '@/components/shared/PlayerAvatar';
import { TeamBadge } from '@/components/shared/TeamBadge';
import { Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Match } from '@/types/match';
import type { PlayerPublic } from '@/types/player';

interface MatchCardProps {
  match: Match;
  players: Map<string, PlayerPublic>;
}

export function MatchCard({ match, players }: MatchCardProps) {
  const player1 = players.get(match.player1_id);
  const player2 = match.player2_id ? players.get(match.player2_id) : null;
  const isScored = match.status === 'final' || match.status === 'scored';

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-4">
          {/* Player 1 */}
          <div className={cn('flex-1 text-right space-y-1', match.winner_id === match.player1_id && 'font-bold')}>
            <div className="flex items-center justify-end gap-2">
              {match.winner_id === match.player1_id && (
                <Trophy className="h-4 w-4 text-frc-amber" />
              )}
              <span>{player1?.display_name ?? 'Unknown'}</span>
              <PlayerAvatar displayName={player1?.display_name ?? '?'} size="sm" />
            </div>
            {isScored && (
              <p className="text-lg font-mono">{match.player1_score?.toFixed(3)}</p>
            )}
            <div className="flex flex-wrap justify-end gap-1">
              {match.player1_team_numbers.map((tn) => (
                <TeamBadge key={tn} teamNumber={tn} size="sm" />
              ))}
            </div>
          </div>

          {/* VS */}
          <div className="flex flex-col items-center px-2">
            <Badge variant={isScored ? 'default' : 'outline'} className="text-xs">
              {isScored ? 'Final' : match.status === 'picks_locked' ? 'Locked' : 'VS'}
            </Badge>
          </div>

          {/* Player 2 */}
          <div className={cn('flex-1 space-y-1', match.winner_id === match.player2_id && 'font-bold')}>
            {player2 ? (
              <>
                <div className="flex items-center gap-2">
                  <PlayerAvatar displayName={player2.display_name} size="sm" />
                  <span>{player2.display_name}</span>
                  {match.winner_id === match.player2_id && (
                    <Trophy className="h-4 w-4 text-frc-amber" />
                  )}
                </div>
                {isScored && (
                  <p className="text-lg font-mono">{match.player2_score?.toFixed(3)}</p>
                )}
                <div className="flex flex-wrap gap-1">
                  {match.player2_team_numbers.map((tn) => (
                    <TeamBadge key={tn} teamNumber={tn} size="sm" />
                  ))}
                </div>
              </>
            ) : (
              <span className="text-muted-foreground italic">BYE</span>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
