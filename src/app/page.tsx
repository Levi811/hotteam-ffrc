'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Trophy, Plus, Users, ArrowRight, Bot, DoorOpen, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

interface RoomInfo {
  code: string;
  name: string;
  status: string;
  season_year: number;
}

const STATUS_COLORS: Record<string, string> = {
  lobby: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/30',
  drafting: 'bg-blue-500/10 text-blue-500 border-blue-500/30',
  active: 'bg-frc-green/10 text-frc-green border-frc-green/30',
  completed: 'bg-muted text-muted-foreground border-border',
};

export default function HomePage() {
  const router = useRouter();
  const [roomCode, setRoomCode] = useState('');
  const [myRooms, setMyRooms] = useState<RoomInfo[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(true);

  useEffect(() => {
    async function loadMyRooms(): Promise<void> {
      try {
        const codes: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key?.startsWith('frc-fantasy:session:')) {
            codes.push(key.replace('frc-fantasy:session:', ''));
          }
        }

        if (codes.length === 0) {
          setRoomsLoading(false);
          return;
        }

        const results = await Promise.all(
          codes.map(async (c) => {
            try {
              const res = await fetch(`/api/rooms/${c}`);
              if (!res.ok) return null;
              const json = await res.json();
              return json.data as RoomInfo;
            } catch {
              return null;
            }
          })
        );

        setMyRooms(results.filter((r): r is RoomInfo => r !== null));
      } catch {
        // silently fail
      } finally {
        setRoomsLoading(false);
      }
    }

    loadMyRooms();
  }, []);

  function handleJoin(): void {
    const code = roomCode.trim().toUpperCase();
    if (code.length > 0) {
      router.push(`/join/${code}`);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4">
      {/* Background gradient decoration */}
      <div className="fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute top-1/4 -left-1/4 h-96 w-96 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute bottom-1/4 -right-1/4 h-96 w-96 rounded-full bg-secondary/10 blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-64 w-64 rounded-full bg-accent/5 blur-3xl" />
      </div>

      <div className="text-center mb-12">
        <div className="flex items-center justify-center gap-3 mb-4">
          <div className="relative">
            <Trophy className="h-12 w-12 text-accent" />
            <Bot className="h-5 w-5 text-primary absolute -bottom-1 -right-1" />
          </div>
          <h1 className="text-5xl font-bold tracking-tight text-foreground sm:text-6xl">
            FRC Fantasy Draft
          </h1>
        </div>
        <p className="text-lg text-muted-foreground max-w-md mx-auto">
          Draft Michigan FRC teams. Compete head-to-head. Dominate the leaderboard.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-2xl">
        {/* Create Room Card */}
        <Card
          className="group cursor-pointer border-border hover:border-primary/50 transition-all duration-300 hover:shadow-lg hover:shadow-primary/5 h-full"
          onClick={() => router.push('/create')}
        >
          <CardHeader className="text-center pb-2">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary group-hover:bg-primary/20 transition-colors">
              <Plus className="h-7 w-7" />
            </div>
            <CardTitle className="text-xl">Create Room</CardTitle>
            <CardDescription>
              Start a new fantasy league and invite your friends
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <Button className="gap-2 group-hover:gap-3 transition-all">
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Button>
          </CardContent>
        </Card>

        {/* Join Room Card */}
        <Card className="border-border hover:border-secondary/50 transition-all duration-300 hover:shadow-lg hover:shadow-secondary/5 h-full">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
              <Users className="h-7 w-7" />
            </div>
            <CardTitle className="text-xl">Join Room</CardTitle>
            <CardDescription>
              Enter a room code to join an existing league
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleJoin();
              }}
              className="flex gap-2"
            >
              <Input
                placeholder="Room code..."
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                className="text-center font-mono tracking-widest uppercase"
                maxLength={8}
              />
              <Button
                type="submit"
                variant="secondary"
                disabled={roomCode.trim().length === 0}
                className="gap-1 shrink-0"
              >
                Join
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* My Rooms Section */}
      {!roomsLoading && myRooms.length > 0 && (
        <div className="w-full max-w-2xl mt-10">
          <div className="flex items-center gap-2 mb-4">
            <DoorOpen className="h-5 w-5 text-muted-foreground" />
            <h2 className="text-lg font-semibold">My Rooms</h2>
          </div>
          <div className="space-y-3">
            {myRooms.map((room) => (
              <Card
                key={room.code}
                className="group cursor-pointer hover:border-primary/30 transition-colors"
                onClick={() => router.push(`/room/${room.code}`)}
              >
                <CardContent className="flex items-center gap-4 py-4 px-5">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium truncate">{room.name}</span>
                      <Badge
                        variant="outline"
                        className={STATUS_COLORS[room.status] ?? ''}
                      >
                        {room.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      <span className="font-mono">{room.code}</span>
                      <span className="mx-1.5">&middot;</span>
                      {room.season_year} Season
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-1 shrink-0 opacity-60 group-hover:opacity-100 transition-opacity"
                  >
                    Enter Room
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {roomsLoading && (
        <div className="mt-10 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading your rooms...
        </div>
      )}

      <footer className="mt-16 text-center text-sm text-muted-foreground">
        <p>Built for FIRST Robotics enthusiasts</p>
      </footer>
    </div>
  );
}
