'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Crown,
  Copy,
  Check,
  Users,
  Settings2,
  Play,
  Loader2,
  AlertCircle,
  Share2,
  ArrowLeftRight,
  Bot,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { useSession } from '@/hooks/useSession';
import { useRoom } from '@/hooks/useRoom';
import { useTeams } from '@/hooks/useTeams';
import { useRealtimeChannel } from '@/hooks/useRealtimeChannel';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export default function RoomLobbyPage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const { getSessionForRoom } = useSession(code);
  const { room, players, isLoading, error, onlinePlayerIds, refetch } = useRoom(code);
  const { teams, myTeams } = useTeams(code, room?.season_year);
  const [isStarting, setIsStarting] = useState(false);
  const [copied, setCopied] = useState(false);

  const session = getSessionForRoom(code);
  const isOwner = session?.isOwner ?? false;

  // Track presence
  const { trackPresence } = useRealtimeChannel({
    channelName: `room:${code}`,
    enabled: !!session?.token,
  });

  // Track presence on mount
  useState(() => {
    if (session?.playerId) {
      trackPresence({ playerId: session.playerId });
    }
  });

  async function handleStartDraft(): Promise<void> {
    setIsStarting(true);
    try {
      const res = await fetch(`/api/rooms/${code}/draft/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.token}`,
        },
      });
      const result = await res.json();
      if (!res.ok) {
        throw new Error(result.error || 'Failed to start draft');
      }
      toast.success('Draft started!');
      router.push(`/room/${code}/draft`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to start draft');
    } finally {
      setIsStarting(false);
    }
  }

  async function handleCopyCode(): Promise<void> {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success('Room code copied!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy');
    }
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <Skeleton className="h-8 w-48" />
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
          <div className="space-y-4">
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-32 w-full" />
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

  const activePlayers = players.filter((p) => p.is_active);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Players */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-muted-foreground" />
              <h2 className="text-lg font-semibold">
                Players ({activePlayers.length}
                {room ? `/${room.settings.maxPlayers}` : ''})
              </h2>
            </div>
            {room?.status === 'lobby' && (
              <Badge variant="outline" className="bg-frc-red/10 text-frc-red border-frc-red/30">
                Waiting for players...
              </Badge>
            )}
          </div>

          <div className="space-y-2">
            <AnimatePresence mode="popLayout">
              {activePlayers.map((player) => {
                const isOnline = onlinePlayerIds.has(player.id);
                const isMe = player.id === session?.playerId;

                return (
                  <motion.div
                    key={player.id}
                    initial={{ opacity: 0, y: -10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    transition={{ duration: 0.2 }}
                    layout
                  >
                    <Card
                      className={cn(
                        'transition-colors',
                        isMe && 'border-primary/30 bg-primary/5'
                      )}
                    >
                      <CardContent className="flex items-center gap-3 py-3 px-4">
                        <div className="relative">
                          <Avatar className="h-10 w-10">
                            <AvatarFallback className={cn(
                              'text-sm font-medium',
                              player.is_owner
                                ? 'bg-accent/20 text-accent'
                                : 'bg-muted text-muted-foreground'
                            )}>
                              {getInitials(player.display_name)}
                            </AvatarFallback>
                          </Avatar>
                          <span
                            className={cn(
                              'absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card',
                              isOnline ? 'bg-frc-green' : 'bg-muted-foreground/30'
                            )}
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium truncate">
                              {player.display_name}
                            </span>
                            {isMe && (
                              <Badge variant="outline" className="text-xs">
                                You
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {isOnline ? 'Online' : 'Offline'}
                          </p>
                        </div>

                        {player.is_owner && (
                          <Badge className="bg-accent/20 text-accent border-accent/30 gap-1">
                            <Crown className="h-3 w-3" />
                            Owner
                          </Badge>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {activePlayers.length === 0 && (
              <Card>
                <CardContent className="py-8 text-center text-muted-foreground">
                  No players yet. Share the room code to invite friends!
                </CardContent>
              </Card>
            )}
          </div>

          {/* Your Roster */}
          {(room?.status === 'active' || room?.status === 'completed') && myTeams.length > 0 && (
            <>
              <div className="h-px bg-gradient-to-r from-frc-blue/40 via-border to-frc-red/40" />
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Bot className="h-5 w-5 text-frc-blue" />
                    <h2 className="text-lg font-semibold">Your Roster</h2>
                    <Badge variant="outline" className="text-xs">
                      {myTeams.length} team{myTeams.length !== 1 ? 's' : ''}
                    </Badge>
                  </div>
                  {room?.settings.allowTrades && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      onClick={() => router.push(`/room/${code}/trades`)}
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" />
                      Propose Trade
                    </Button>
                  )}
                </div>

                <div className="space-y-2">
                  {myTeams.map((pt) => {
                    const teamData = teams.find((t) => t.team_number === pt.team_number);
                    return (
                      <Card key={pt.team_number} className="transition-colors hover:border-primary/20">
                        <CardContent className="flex items-center gap-3 py-3 px-4">
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold text-sm shrink-0">
                            {pt.team_number}
                          </div>
                          <div className="flex-1 min-w-0">
                            <span className="font-medium text-sm truncate block">
                              {teamData?.nickname ?? `Team ${pt.team_number}`}
                            </span>
                            {teamData?.city && (
                              <p className="text-xs text-muted-foreground truncate">
                                {teamData.city}{teamData.state_prov ? `, ${teamData.state_prov}` : ''}
                              </p>
                            )}
                          </div>
                          <div className="text-right shrink-0 space-y-0.5">
                            {teamData && teamData.total_matches_played > 0 && (
                              <p className="text-xs font-medium">
                                {(teamData.win_percentage * 100).toFixed(0)}% W
                              </p>
                            )}
                            {teamData?.epa_total != null && (
                              <p className="text-xs text-muted-foreground">
                                EPA {teamData.epa_total.toFixed(1)}
                              </p>
                            )}
                          </div>
                          <Badge variant="outline" className="text-[10px] shrink-0">
                            {pt.acquired_via}
                          </Badge>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right Column: Room Info & Actions */}
        <div className="space-y-4">
          {/* Share Card */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Share2 className="h-4 w-4 text-muted-foreground" />
                <CardTitle className="text-sm">Share Room</CardTitle>
              </div>
              <CardDescription className="text-xs">
                Send this code to your friends to join
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <div className="flex-1 rounded-lg border border-border bg-muted/50 px-4 py-3 text-center">
                  <span className="font-mono text-2xl font-bold tracking-[0.3em] text-foreground">
                    {code}
                  </span>
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handleCopyCode}
                  className="h-12 w-12 shrink-0"
                >
                  {copied ? (
                    <Check className="h-5 w-5 text-frc-green" />
                  ) : (
                    <Copy className="h-5 w-5" />
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Room Settings Card */}
          {room && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <Settings2 className="h-4 w-4 text-muted-foreground" />
                  <CardTitle className="text-sm">Room Settings</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Season Year</span>
                  <span className="font-medium">{room.season_year}</span>
                </div>
                <Separator />
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Max Players</span>
                  <span className="font-medium">{room.settings.maxPlayers}</span>
                </div>
                <Separator />
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Teams Per Player</span>
                  <span className="font-medium">{room.settings.teamsPerPlayer}</span>
                </div>
                <Separator />
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Draft Timer</span>
                  <span className="font-medium">{room.settings.draftTimerSeconds}s</span>
                </div>
                <Separator />
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Trades</span>
                  <Badge variant={room.settings.allowTrades ? 'default' : 'outline'} className="text-xs">
                    {room.settings.allowTrades ? 'Enabled' : 'Disabled'}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Start Draft Button */}
          {room?.status === 'lobby' && isOwner && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <Button
                className="w-full gap-2"
                size="lg"
                onClick={handleStartDraft}
                disabled={isStarting || activePlayers.length < 2}
              >
                {isStarting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Starting Draft...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Start Draft
                  </>
                )}
              </Button>
              {activePlayers.length < 2 && (
                <p className="text-xs text-muted-foreground text-center mt-2">
                  Need at least 2 players to start
                </p>
              )}
            </motion.div>
          )}

          {room?.status === 'drafting' && (
            <Button
              className="w-full gap-2"
              onClick={() => router.push(`/room/${code}/draft`)}
            >
              <Play className="h-4 w-4" />
              Go to Draft
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
