'use client';

import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { TeamBadge } from '@/components/shared/TeamBadge';
import { PlayerAvatar } from '@/components/shared/PlayerAvatar';
import { ArrowLeftRight, Check, X, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Trade } from '@/types/trade';
import type { PlayerPublic } from '@/types/player';

interface TradeCardProps {
  trade: Trade;
  players: Map<string, PlayerPublic>;
  currentPlayerId: string;
  onAccept?: () => void;
  onReject?: () => void;
  onCancel?: () => void;
  isLoading?: boolean;
}

const statusColors: Record<string, string> = {
  pending: 'bg-amber-500/10 text-amber-500 border-amber-500/30',
  accepted: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30',
  rejected: 'bg-red-500/10 text-red-500 border-red-500/30',
  cancelled: 'bg-gray-500/10 text-gray-500 border-gray-500/30',
  expired: 'bg-gray-500/10 text-gray-500 border-gray-500/30',
};

export function TradeCard({
  trade,
  players,
  currentPlayerId,
  onAccept,
  onReject,
  onCancel,
  isLoading,
}: TradeCardProps) {
  const proposer = players.get(trade.proposer_id);
  const receiver = players.get(trade.receiver_id);
  const isReceiver = trade.receiver_id === currentPlayerId;
  const isProposer = trade.proposer_id === currentPlayerId;
  const isPending = trade.status === 'pending';

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <Badge variant="outline" className={cn('text-xs', statusColors[trade.status])}>
            {trade.status}
          </Badge>
          {isPending && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" />
              <span>
                Expires {new Date(trade.expires_at).toLocaleDateString()}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-4">
          {/* Proposer side */}
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <PlayerAvatar displayName={proposer?.display_name ?? '?'} size="sm" />
              <span className="text-sm font-medium">{proposer?.display_name ?? 'Unknown'} offers</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {trade.proposer_team_numbers.map((tn) => (
                <TeamBadge key={tn} teamNumber={tn} size="sm" />
              ))}
            </div>
          </div>

          <ArrowLeftRight className="h-5 w-5 text-muted-foreground shrink-0" />

          {/* Receiver side */}
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <PlayerAvatar displayName={receiver?.display_name ?? '?'} size="sm" />
              <span className="text-sm font-medium">{receiver?.display_name ?? 'Unknown'} gives</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {trade.receiver_team_numbers.map((tn) => (
                <TeamBadge key={tn} teamNumber={tn} size="sm" />
              ))}
            </div>
          </div>
        </div>

        {trade.message && (
          <p className="text-sm text-muted-foreground italic">
            &ldquo;{trade.message}&rdquo;
          </p>
        )}
      </CardContent>

      {isPending && (isReceiver || isProposer) && (
        <CardFooter className="p-4 pt-0 gap-2">
          {isReceiver && (
            <>
              <Button size="sm" onClick={onAccept} disabled={isLoading}>
                <Check className="h-4 w-4 mr-1" />
                Accept
              </Button>
              <Button size="sm" variant="destructive" onClick={onReject} disabled={isLoading}>
                <X className="h-4 w-4 mr-1" />
                Reject
              </Button>
            </>
          )}
          {isProposer && (
            <Button size="sm" variant="outline" onClick={onCancel} disabled={isLoading}>
              Cancel Trade
            </Button>
          )}
        </CardFooter>
      )}
    </Card>
  );
}
