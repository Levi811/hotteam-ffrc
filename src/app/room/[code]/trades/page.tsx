'use client';

import { useState, useMemo } from 'react';
import { useParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeftRight,
  Plus,
  Check,
  X,
  Clock,
  Loader2,
  AlertCircle,
  MessageSquare,
  ArrowRight,
  Ban,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useSession } from '@/hooks/useSession';
import { useRoom } from '@/hooks/useRoom';
import { useTeams } from '@/hooks/useTeams';
import { useTrades } from '@/hooks/useTrades';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import type { Trade, PlayerPublic, TeamCache } from '@/types';

export default function TradesPage() {
  const { code } = useParams<{ code: string }>();
  const { getSessionForRoom } = useSession(code);
  const { players } = useRoom(code);
  const { myTeams: playerTeams, teams: allTeams } = useTeams(code);
  const {
    trades,
    pendingReceived,
    pendingSent,
    proposeTrade,
    respondToTrade,
    isLoading,
    error,
    refetch,
  } = useTrades(code);

  const session = getSessionForRoom(code);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedReceiver, setSelectedReceiver] = useState('');
  const [myOfferedTeams, setMyOfferedTeams] = useState<Set<number>>(new Set());
  const [requestedTeams, setRequestedTeams] = useState<Set<number>>(new Set());
  const [tradeMessage, setTradeMessage] = useState('');
  const [isProposing, setIsProposing] = useState(false);
  const [respondingTradeId, setRespondingTradeId] = useState<string | null>(null);

  // Team lookup
  const teamLookup = useMemo(() => {
    const map = new Map<number, TeamCache>();
    allTeams.forEach((t) => map.set(t.team_number, t));
    return map;
  }, [allTeams]);

  // My team numbers
  const myTeamNumbers = useMemo(() => {
    return playerTeams.map((pt) => pt.team_number);
  }, [playerTeams]);

  // Other players (excluding self)
  const otherPlayers = useMemo(() => {
    return players.filter((p) => p.id !== session?.playerId && p.is_active);
  }, [players, session?.playerId]);

  // Player name lookup
  const playerNameMap = useMemo(() => {
    const map = new Map<string, string>();
    players.forEach((p) => map.set(p.id, p.display_name));
    return map;
  }, [players]);

  // Historical trades (completed)
  const historyTrades = useMemo(() => {
    return trades.filter(
      (t) => t.status !== 'pending'
    );
  }, [trades]);

  function toggleMyTeam(num: number): void {
    setMyOfferedTeams((prev) => {
      const next = new Set(prev);
      if (next.has(num)) {
        next.delete(num);
      } else {
        next.add(num);
      }
      return next;
    });
  }

  function toggleRequestedTeam(num: number): void {
    setRequestedTeams((prev) => {
      const next = new Set(prev);
      if (next.has(num)) {
        next.delete(num);
      } else {
        next.add(num);
      }
      return next;
    });
  }

  // Get receiver's teams (from all players' teams via API - simplified approach)
  // For now, we show all available teams as potentially tradeable
  const receiverTeamNumbers = useMemo<number[]>(() => {
    // This would ideally come from an API call for the receiver's roster
    // For simplicity, we filter picks/trades data or show a note
    return [];
  }, []);

  async function handleProposeTrade(): Promise<void> {
    if (!selectedReceiver || myOfferedTeams.size === 0 || requestedTeams.size === 0) return;
    setIsProposing(true);
    try {
      await proposeTrade({
        receiverId: selectedReceiver,
        proposerTeamNumbers: Array.from(myOfferedTeams),
        receiverTeamNumbers: Array.from(requestedTeams),
        message: tradeMessage || undefined,
      });
      toast.success('Trade proposed!');
      setDialogOpen(false);
      resetTradeForm();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to propose trade');
    } finally {
      setIsProposing(false);
    }
  }

  async function handleRespondToTrade(tradeId: string, action: 'accept' | 'reject'): Promise<void> {
    setRespondingTradeId(tradeId);
    try {
      await respondToTrade(tradeId, action);
      toast.success(action === 'accept' ? 'Trade accepted!' : 'Trade rejected');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Failed to ${action} trade`);
    } finally {
      setRespondingTradeId(null);
    }
  }

  function resetTradeForm(): void {
    setSelectedReceiver('');
    setMyOfferedTeams(new Set());
    setRequestedTeams(new Set());
    setTradeMessage('');
  }

  function getTeamLabel(num: number): string {
    const team = teamLookup.get(num);
    return team ? `${num} - ${team.nickname}` : `Team ${num}`;
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
        <Skeleton className="h-10 w-48" />
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-32 w-full" />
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
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ArrowLeftRight className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Trade Center</h2>
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2" onClick={resetTradeForm}>
              <Plus className="h-4 w-4" />
              Propose Trade
            </Button>
          </DialogTrigger>

          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Propose a Trade</DialogTitle>
              <DialogDescription>
                Select a player and the teams you want to exchange.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              {/* Select Receiver */}
              <div className="space-y-2">
                <Label>Trade With</Label>
                <Select value={selectedReceiver} onValueChange={setSelectedReceiver}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a player..." />
                  </SelectTrigger>
                  <SelectContent>
                    {otherPlayers.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.display_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* My Teams to Offer */}
              <div className="space-y-2">
                <Label>Your Teams to Offer</Label>
                <div className="flex flex-wrap gap-2">
                  {myTeamNumbers.map((num) => (
                    <Badge
                      key={num}
                      variant={myOfferedTeams.has(num) ? 'default' : 'outline'}
                      className="cursor-pointer transition-colors"
                      onClick={() => toggleMyTeam(num)}
                    >
                      {getTeamLabel(num)}
                    </Badge>
                  ))}
                  {myTeamNumbers.length === 0 && (
                    <p className="text-xs text-muted-foreground">No teams on your roster</p>
                  )}
                </div>
              </div>

              {/* Teams to Request */}
              <div className="space-y-2">
                <Label>Teams to Request (enter team numbers)</Label>
                <Input
                  placeholder="Enter team numbers separated by commas (e.g., 254, 1678)"
                  onBlur={(e) => {
                    const nums = e.target.value
                      .split(',')
                      .map((s) => parseInt(s.trim(), 10))
                      .filter((n) => !isNaN(n) && n > 0);
                    setRequestedTeams(new Set(nums));
                  }}
                />
                {requestedTeams.size > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {Array.from(requestedTeams).map((num) => (
                      <Badge key={num} variant="secondary" className="text-xs">
                        {getTeamLabel(num)}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {/* Message */}
              <div className="space-y-2">
                <Label>Message (optional)</Label>
                <Input
                  placeholder="Add a message to your trade offer..."
                  value={tradeMessage}
                  onChange={(e) => setTradeMessage(e.target.value)}
                  maxLength={500}
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="ghost" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleProposeTrade}
                disabled={
                  isProposing ||
                  !selectedReceiver ||
                  myOfferedTeams.size === 0 ||
                  requestedTeams.size === 0
                }
                className="gap-2"
              >
                {isProposing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Proposing...
                  </>
                ) : (
                  <>
                    <ArrowLeftRight className="h-4 w-4" />
                    Propose Trade
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Pending Received Trades */}
      {pendingReceived.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-frc-red flex items-center gap-2 border-l-2 border-frc-red pl-2">
            <Clock className="h-3 w-3" />
            Trades Received ({pendingReceived.length})
          </h3>
          {pendingReceived.map((trade) => (
            <TradeCard
              key={trade.id}
              trade={trade}
              playerNameMap={playerNameMap}
              teamLookup={teamLookup}
              currentPlayerId={session?.playerId ?? ''}
              type="received"
              onRespond={handleRespondToTrade}
              isResponding={respondingTradeId === trade.id}
            />
          ))}
        </div>
      )}

      {/* Pending Sent Trades */}
      {pendingSent.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-frc-blue flex items-center gap-2 border-l-2 border-frc-blue pl-2">
            <ArrowRight className="h-3 w-3" />
            Trades Sent ({pendingSent.length})
          </h3>
          {pendingSent.map((trade) => (
            <TradeCard
              key={trade.id}
              trade={trade}
              playerNameMap={playerNameMap}
              teamLookup={teamLookup}
              currentPlayerId={session?.playerId ?? ''}
              type="sent"
              onRespond={handleRespondToTrade}
              isResponding={respondingTradeId === trade.id}
            />
          ))}
        </div>
      )}

      {/* No Pending Trades */}
      {pendingReceived.length === 0 && pendingSent.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <ArrowLeftRight className="h-8 w-8 mx-auto mb-3 opacity-50" />
            <p>No pending trades.</p>
            <p className="text-xs mt-1">Click &quot;Propose Trade&quot; to start a trade.</p>
          </CardContent>
        </Card>
      )}

      {/* Trade History */}
      {historyTrades.length > 0 && (
        <>
          <Separator />
          <div className="space-y-3">
            <h3 className="text-sm font-medium text-muted-foreground">Trade History</h3>
            {historyTrades.map((trade) => (
              <TradeCard
                key={trade.id}
                trade={trade}
                playerNameMap={playerNameMap}
                teamLookup={teamLookup}
                currentPlayerId={session?.playerId ?? ''}
                type="history"
                onRespond={handleRespondToTrade}
                isResponding={false}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- Trade Card Sub-Component ---------- */

interface TradeCardProps {
  trade: Trade;
  playerNameMap: Map<string, string>;
  teamLookup: Map<number, TeamCache>;
  currentPlayerId: string;
  type: 'received' | 'sent' | 'history';
  onRespond: (tradeId: string, action: 'accept' | 'reject') => Promise<void>;
  isResponding: boolean;
}

function TradeCard({
  trade,
  playerNameMap,
  teamLookup,
  currentPlayerId,
  type,
  onRespond,
  isResponding,
}: TradeCardProps) {
  const proposerName = playerNameMap.get(trade.proposer_id) ?? 'Unknown';
  const receiverName = playerNameMap.get(trade.receiver_id) ?? 'Unknown';

  function getStatusBadge(): React.ReactNode {
    switch (trade.status) {
      case 'pending':
        return <Badge variant="outline" className="text-accent border-accent/30">Pending</Badge>;
      case 'accepted':
        return <Badge className="bg-frc-green text-white">Accepted</Badge>;
      case 'rejected':
        return <Badge variant="destructive">Rejected</Badge>;
      case 'cancelled':
        return <Badge variant="outline">Cancelled</Badge>;
      case 'expired':
        return <Badge variant="outline" className="text-muted-foreground">Expired</Badge>;
      default:
        return null;
    }
  }

  function getTeamLabel(num: number): string {
    const team = teamLookup.get(num);
    return team ? `${num} - ${team.nickname}` : `Team ${num}`;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
    >
      <Card>
        <CardContent className="p-4 space-y-3">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm">
              <span className="font-medium">{proposerName}</span>
              <ArrowRight className="h-3 w-3 text-muted-foreground" />
              <span className="font-medium">{receiverName}</span>
            </div>
            {getStatusBadge()}
          </div>

          {/* Trade Details */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-muted-foreground mb-1">
                {trade.proposer_id === currentPlayerId ? 'You offer' : `${proposerName} offers`}
              </p>
              <div className="flex flex-wrap gap-1">
                {trade.proposer_team_numbers.map((num) => (
                  <Badge key={num} variant="outline" className="text-xs font-mono">
                    {getTeamLabel(num)}
                  </Badge>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">
                {trade.receiver_id === currentPlayerId ? 'You give' : `${receiverName} gives`}
              </p>
              <div className="flex flex-wrap gap-1">
                {trade.receiver_team_numbers.map((num) => (
                  <Badge key={num} variant="outline" className="text-xs font-mono">
                    {getTeamLabel(num)}
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          {/* Message */}
          {trade.message && (
            <div className="flex items-start gap-2 text-xs text-muted-foreground bg-muted/50 rounded-md p-2">
              <MessageSquare className="h-3 w-3 mt-0.5 shrink-0" />
              <p>{trade.message}</p>
            </div>
          )}

          {/* Actions */}
          {type === 'received' && trade.status === 'pending' && (
            <div className="flex gap-2 pt-1">
              <Button
                size="sm"
                className="gap-1 flex-1"
                onClick={() => onRespond(trade.id, 'accept')}
                disabled={isResponding}
              >
                {isResponding ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Check className="h-3 w-3" />
                )}
                Accept
              </Button>
              <Button
                size="sm"
                variant="destructive"
                className="gap-1 flex-1"
                onClick={() => onRespond(trade.id, 'reject')}
                disabled={isResponding}
              >
                {isResponding ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <X className="h-3 w-3" />
                )}
                Reject
              </Button>
            </div>
          )}

          {type === 'sent' && trade.status === 'pending' && (
            <div className="flex justify-end pt-1">
              <Button
                size="sm"
                variant="ghost"
                className="gap-1 text-muted-foreground"
                onClick={() => onRespond(trade.id, 'reject')}
                disabled={isResponding}
              >
                <Ban className="h-3 w-3" />
                Cancel Trade
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
