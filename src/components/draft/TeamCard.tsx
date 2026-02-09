'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn, formatWinPercentage, formatEpa } from '@/lib/utils';
import type { TeamCache } from '@/types/team';

interface TeamCardProps {
  team: TeamCache;
  onClick?: () => void;
  selected?: boolean;
  disabled?: boolean;
  compact?: boolean;
}

export function TeamCard({ team, onClick, selected, disabled, compact }: TeamCardProps) {
  return (
    <Card
      className={cn(
        'cursor-pointer transition-all duration-150',
        selected && 'ring-2 ring-frc-blue bg-frc-blue/10',
        disabled && 'opacity-40 cursor-not-allowed',
        !disabled && !selected && 'hover:border-frc-blue/50 hover:bg-card/80',
        compact && 'p-0'
      )}
      onClick={disabled ? undefined : onClick}
    >
      <CardContent className={cn('space-y-1', compact ? 'p-3' : 'p-4')}>
        <div className="flex items-center justify-between">
          <span className="font-mono text-lg font-bold text-frc-amber">{team.team_number}</span>
          {team.epa_total !== null && (
            <Badge variant="secondary" className="text-xs">
              EPA {formatEpa(team.epa_total)}
            </Badge>
          )}
        </div>
        <p className={cn('font-medium truncate', compact ? 'text-sm' : 'text-base')}>
          {team.nickname}
        </p>
        {!compact && (
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            {team.city && (
              <span>
                {team.city}, {team.state_prov}
              </span>
            )}
          </div>
        )}
        <div className="flex items-center gap-3 text-xs">
          <span className={cn(
            'font-medium',
            team.win_percentage >= 0.6 ? 'text-emerald-400' :
            team.win_percentage >= 0.4 ? 'text-amber-400' : 'text-red-400'
          )}>
            {formatWinPercentage(team.win_percentage)}
          </span>
          <span className="text-muted-foreground">
            {team.event_wins}W-{team.event_losses}L-{team.event_ties}T
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
