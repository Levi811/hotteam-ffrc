'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowLeft, Loader2, LogIn, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useSession } from '@/hooks/useSession';
import { toast } from 'sonner';
import type { Room } from '@/types';

export default function JoinRoomPage() {
  const router = useRouter();
  const { code } = useParams<{ code: string }>();
  const { setSession, getSessionForRoom } = useSession();
  const [displayName, setDisplayName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [room, setRoom] = useState<Room | null>(null);
  const [roomLoading, setRoomLoading] = useState(true);
  const [roomError, setRoomError] = useState<string | null>(null);

  // Check if already in room
  useEffect(() => {
    const existing = getSessionForRoom(code);
    if (existing?.token) {
      router.replace(`/room/${code}`);
    }
  }, [code, getSessionForRoom, router]);

  // Fetch room info
  useEffect(() => {
    async function fetchRoom(): Promise<void> {
      try {
        const res = await fetch(`/api/rooms/${code}`);
        const data = await res.json();
        if (!res.ok) {
          setRoomError(data.error || 'Room not found');
        } else {
          setRoom(data.data);
        }
      } catch {
        setRoomError('Failed to load room info');
      } finally {
        setRoomLoading(false);
      }
    }
    fetchRoom();
  }, [code]);

  async function handleJoin(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!displayName.trim()) return;

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/rooms/${code}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: displayName.trim() }),
      });

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.error || 'Failed to join room');
      }

      setSession(code, result.data.sessionToken, result.data.playerId, false);
      toast.success('Joined room!');
      router.push(`/room/${code}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to join room');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md"
      >
        <Button
          variant="ghost"
          className="mb-4 gap-2 text-muted-foreground"
          onClick={() => router.push('/')}
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>

        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
              <LogIn className="h-6 w-6" />
            </div>
            <CardTitle className="text-xl">Join Room</CardTitle>
            {roomLoading ? (
              <Skeleton className="h-4 w-48 mx-auto mt-1" />
            ) : roomError ? (
              <CardDescription className="text-destructive flex items-center justify-center gap-1">
                <AlertCircle className="h-3 w-3" />
                {roomError}
              </CardDescription>
            ) : room ? (
              <div className="space-y-1">
                <CardDescription className="text-base font-medium text-foreground">
                  {room.name}
                </CardDescription>
                <div className="flex items-center justify-center gap-2">
                  <Badge variant="outline" className="font-mono">
                    {code}
                  </Badge>
                  <Badge variant="secondary">{room.season_year}</Badge>
                </div>
              </div>
            ) : null}
          </CardHeader>

          <CardContent>
            {roomError ? (
              <div className="text-center space-y-3">
                <p className="text-sm text-muted-foreground">
                  This room doesn&apos;t exist or is no longer available.
                </p>
                <Button variant="outline" onClick={() => router.push('/')}>
                  Go Home
                </Button>
              </div>
            ) : (
              <form onSubmit={handleJoin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="displayName">Your Display Name</Label>
                  <Input
                    id="displayName"
                    placeholder="e.g., RoboChamp42"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    maxLength={30}
                    autoFocus
                    disabled={roomLoading}
                  />
                  <p className="text-xs text-muted-foreground">
                    This is how other players will see you
                  </p>
                </div>

                <Button
                  type="submit"
                  className="w-full gap-2"
                  size="lg"
                  disabled={isSubmitting || roomLoading || !displayName.trim()}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Joining...
                    </>
                  ) : (
                    <>
                      <LogIn className="h-4 w-4" />
                      Join Room
                    </>
                  )}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
