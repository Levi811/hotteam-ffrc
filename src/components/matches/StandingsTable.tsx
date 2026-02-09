'use client';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PlayerAvatar } from '@/components/shared/PlayerAvatar';
import { cn } from '@/lib/utils';
import type { Standing } from '@/types/match';

interface StandingsTableProps {
  standings: Standing[];
  currentPlayerId: string;
}

export function StandingsTable({ standings, currentPlayerId }: StandingsTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-12">#</TableHead>
          <TableHead>Player</TableHead>
          <TableHead className="text-center">W</TableHead>
          <TableHead className="text-center">L</TableHead>
          <TableHead className="text-center">D</TableHead>
          <TableHead className="text-right">Score</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {standings.map((standing) => (
          <TableRow
            key={standing.player_id}
            className={cn(
              standing.player_id === currentPlayerId && 'bg-frc-blue/10'
            )}
          >
            <TableCell className="font-mono">
              {standing.rank <= 3 ? (
                <span className={cn(
                  'font-bold',
                  standing.rank === 1 && 'text-frc-amber',
                  standing.rank === 2 && 'text-gray-400',
                  standing.rank === 3 && 'text-amber-700'
                )}>
                  {standing.rank}
                </span>
              ) : (
                standing.rank
              )}
            </TableCell>
            <TableCell>
              <div className="flex items-center gap-2">
                <PlayerAvatar displayName={standing.display_name} size="sm" />
                <span className={cn(
                  standing.player_id === currentPlayerId && 'font-semibold text-frc-blue'
                )}>
                  {standing.display_name}
                </span>
              </div>
            </TableCell>
            <TableCell className="text-center font-mono text-emerald-400">
              {standing.wins}
            </TableCell>
            <TableCell className="text-center font-mono text-red-400">
              {standing.losses}
            </TableCell>
            <TableCell className="text-center font-mono text-muted-foreground">
              {standing.draws}
            </TableCell>
            <TableCell className="text-right font-mono">
              {standing.total_score.toFixed(3)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
