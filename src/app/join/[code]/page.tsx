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
      {/* Background decorations */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        {/* Dot matrix pattern */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.07]" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="dots-join" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="12" cy="12" r="1" fill="white" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#dots-join)" />
        </svg>
        {/* Corner glows */}
        <div className="absolute -top-32 -left-32 h-[500px] w-[500px] rounded-full bg-frc-blue/15 blur-[150px]" />
        <div className="absolute -bottom-32 -right-32 h-[500px] w-[500px] rounded-full bg-frc-red/15 blur-[150px]" />
        {/* Faint gear */}
        <svg className="absolute bottom-8 left-8 w-20 h-20 text-frc-amber/[0.07] animate-[spin_90s_linear_infinite_reverse]" viewBox="0 0 100 100" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
          <path d="M50 10 L54 10 L56 2 L60 2 L62 10 L66 12 L72 6 L76 8 L74 16 L78 20 L86 18 L88 22 L82 28 L84 32 L92 34 L92 38 L84 40 L84 44 L92 50 L90 54 L82 52 L78 56 L82 64 L78 66 L74 60 L70 62 L72 70 L68 72 L64 66 L60 66 L60 74 L56 74 L54 66 L50 66 L46 74 L42 74 L42 66 L38 66 L36 74 L32 72 L34 64 L30 62 L26 66 L22 64 L26 56 L22 52 L14 54 L12 50 L20 44 L20 40 L12 38 L12 34 L20 32 L22 28 L16 22 L18 18 L26 20 L30 16 L28 8 L32 6 L38 12 L42 10 L42 2 L46 2 L48 10Z" />
          <circle cx="50" cy="38" r="14" fill="#0a0a0a" />
        </svg>
      </div>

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
                  <Badge variant="outline" className="font-mono bg-frc-blue/10 text-frc-blue border-frc-blue/30">
                    {code}
                  </Badge>
                  <Badge variant="outline" className="bg-frc-red/10 text-frc-red border-frc-red/30">{room.season_year}</Badge>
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
