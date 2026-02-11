'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Plus, Users, ArrowRight, DoorOpen, Loader2 } from 'lucide-react';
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
  lobby: 'bg-frc-amber/10 text-frc-amber border-frc-amber/30',
  drafting: 'bg-frc-blue/10 text-frc-blue border-frc-blue/30',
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
              const controller = new AbortController();
              const timeout = setTimeout(() => controller.abort(), 5000);
              const res = await fetch(`/api/rooms/${c}`, { signal: controller.signal });
              clearTimeout(timeout);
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
      {/* Background layers */}
      <div className="fixed inset-0 -z-10 overflow-hidden">
        {/* Aurora gradient mesh */}
        <div
          className="absolute top-0 left-0 right-0 h-[600px] opacity-[0.12]"
          style={{
            background: 'radial-gradient(ellipse 80% 50% at 20% 40%, #0066B3, transparent), radial-gradient(ellipse 60% 40% at 80% 60%, #ED1C24, transparent), radial-gradient(ellipse 50% 30% at 50% 30%, #D4A84B, transparent)',
            animation: 'aurora 20s ease-in-out infinite alternate',
          }}
        />

        {/* Blueprint grid pattern */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.10]" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="0.5" />
            </pattern>
            <pattern id="grid-lg" width="200" height="200" patternUnits="userSpaceOnUse">
              <rect width="200" height="200" fill="url(#grid)" />
              <path d="M 200 0 L 0 0 0 200" fill="none" stroke="white" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid-lg)" />
        </svg>

        {/* Alliance color glows */}
        <div className="absolute top-1/4 -left-1/4 h-[500px] w-[500px] rounded-full bg-frc-blue/25 blur-[120px]" />
        <div className="absolute bottom-1/4 -right-1/4 h-[500px] w-[500px] rounded-full bg-frc-red/25 blur-[120px]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-80 w-80 rounded-full bg-frc-amber/15 blur-[100px]" />

        {/* Decorative gear shapes */}
        <svg className="absolute top-16 left-16 w-32 h-32 text-frc-blue/[0.12] animate-[spin_60s_linear_infinite]" viewBox="0 0 100 100" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
          <path d="M50 10 L54 10 L56 2 L60 2 L62 10 L66 12 L72 6 L76 8 L74 16 L78 20 L86 18 L88 22 L82 28 L84 32 L92 34 L92 38 L84 40 L84 44 L92 50 L90 54 L82 52 L78 56 L82 64 L78 66 L74 60 L70 62 L72 70 L68 72 L64 66 L60 66 L60 74 L56 74 L54 66 L50 66 L46 74 L42 74 L42 66 L38 66 L36 74 L32 72 L34 64 L30 62 L26 66 L22 64 L26 56 L22 52 L14 54 L12 50 L20 44 L20 40 L12 38 L12 34 L20 32 L22 28 L16 22 L18 18 L26 20 L30 16 L28 8 L32 6 L38 12 L42 10 L42 2 L46 2 L48 10Z" />
          <circle cx="50" cy="38" r="14" fill="#0a0a0a" />
        </svg>

        <svg className="absolute bottom-24 right-20 w-24 h-24 text-frc-red/[0.12] animate-[spin_45s_linear_infinite_reverse]" viewBox="0 0 100 100" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
          <path d="M50 10 L54 10 L56 2 L60 2 L62 10 L66 12 L72 6 L76 8 L74 16 L78 20 L86 18 L88 22 L82 28 L84 32 L92 34 L92 38 L84 40 L84 44 L92 50 L90 54 L82 52 L78 56 L82 64 L78 66 L74 60 L70 62 L72 70 L68 72 L64 66 L60 66 L60 74 L56 74 L54 66 L50 66 L46 74 L42 74 L42 66 L38 66 L36 74 L32 72 L34 64 L30 62 L26 66 L22 64 L26 56 L22 52 L14 54 L12 50 L20 44 L20 40 L12 38 L12 34 L20 32 L22 28 L16 22 L18 18 L26 20 L30 16 L28 8 L32 6 L38 12 L42 10 L42 2 L46 2 L48 10Z" />
          <circle cx="50" cy="38" r="14" fill="#0a0a0a" />
        </svg>

        <svg className="absolute top-1/2 right-1/3 w-16 h-16 text-frc-amber/[0.10] animate-[spin_80s_linear_infinite]" viewBox="0 0 100 100" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
          <path d="M50 10 L54 10 L56 2 L60 2 L62 10 L66 12 L72 6 L76 8 L74 16 L78 20 L86 18 L88 22 L82 28 L84 32 L92 34 L92 38 L84 40 L84 44 L92 50 L90 54 L82 52 L78 56 L82 64 L78 66 L74 60 L70 62 L72 70 L68 72 L64 66 L60 66 L60 74 L56 74 L54 66 L50 66 L46 74 L42 74 L42 66 L38 66 L36 74 L32 72 L34 64 L30 62 L26 66 L22 64 L26 56 L22 52 L14 54 L12 50 L20 44 L20 40 L12 38 L12 34 L20 32 L22 28 L16 22 L18 18 L26 20 L30 16 L28 8 L32 6 L38 12 L42 10 L42 2 L46 2 L48 10Z" />
          <circle cx="50" cy="38" r="14" fill="#0a0a0a" />
        </svg>

        {/* Hexagon cluster — top right */}
        <svg className="absolute -top-4 right-1/4 w-48 h-48 text-white/[0.08]" viewBox="0 0 200 200" fill="none" stroke="currentColor" strokeWidth="1" xmlns="http://www.w3.org/2000/svg">
          <polygon points="100,10 145,35 145,85 100,110 55,85 55,35" />
          <polygon points="145,85 190,110 190,160 145,185 100,160 100,110" />
          <polygon points="55,85 100,110 100,160 55,185 10,160 10,110" />
        </svg>

        {/* Circuit traces — bottom left */}
        <svg className="absolute bottom-1/3 left-8 w-40 h-40 text-frc-blue/[0.12]" viewBox="0 0 160 160" fill="none" stroke="currentColor" strokeWidth="1.5" xmlns="http://www.w3.org/2000/svg">
          <path d="M10 80 H50 L70 40 H110" strokeLinecap="round" />
          <path d="M10 100 H40 L60 120 H100 L120 80 H150" strokeLinecap="round" />
          <path d="M30 140 H60 L80 100" strokeLinecap="round" />
          <circle cx="110" cy="40" r="4" fill="currentColor" />
          <circle cx="150" cy="80" r="4" fill="currentColor" />
          <circle cx="80" cy="100" r="3" fill="currentColor" />
          <circle cx="10" cy="80" r="3" fill="currentColor" />
          <circle cx="10" cy="100" r="3" fill="currentColor" />
          <circle cx="30" cy="140" r="3" fill="currentColor" />
        </svg>

        {/* Animated field boundary lines */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.07]" xmlns="http://www.w3.org/2000/svg">
          <line x1="0" y1="100%" x2="30%" y2="0" stroke="#0066B3" strokeWidth="1" strokeDasharray="8 16" style={{ animation: 'dash-scroll 30s linear infinite' }} />
          <line x1="100%" y1="0" x2="70%" y2="100%" stroke="#ED1C24" strokeWidth="1" strokeDasharray="8 16" style={{ animation: 'dash-scroll 30s linear infinite reverse' }} />
        </svg>

        {/* Scanline overlay */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.025]"
          style={{ background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(255,255,255,0.03) 2px, rgba(255,255,255,0.03) 4px)' }}
        />

        {/* Noise texture */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.05]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
            backgroundRepeat: 'repeat',
            backgroundSize: '256px 256px',
          }}
        />
      </div>

      <div className="text-center mb-12">
        <div className="flex items-center justify-center gap-4 mb-4">
          <Image
            src="/first-logo.svg"
            alt="FIRST Robotics"
            width={48}
            height={48}
            className="opacity-90"
          />
          <h1 className="text-5xl tracking-tight text-foreground sm:text-6xl">
            <span className="font-black">FRC</span>{' '}
            <span className="font-bold">Fantasy Draft</span>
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
