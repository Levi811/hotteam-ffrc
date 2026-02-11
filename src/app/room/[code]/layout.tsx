'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  Copy,
  Check,
  Home,
  LayoutGrid,
  Target,
  Swords,
  ArrowLeftRight,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useSession } from '@/hooks/useSession';
import { useRoom } from '@/hooks/useRoom';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import type { RoomStatus } from '@/types';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  showWhen: RoomStatus[];
}

function getStatusColor(status: RoomStatus): string {
  switch (status) {
    case 'lobby':
      return 'bg-accent text-accent-foreground';
    case 'drafting':
      return 'bg-primary text-primary-foreground';
    case 'active':
      return 'bg-frc-green text-white';
    case 'completed':
      return 'bg-muted text-muted-foreground';
    case 'archived':
      return 'bg-muted text-muted-foreground';
    default:
      return 'bg-muted text-muted-foreground';
  }
}

function getStatusLabel(status: RoomStatus): string {
  switch (status) {
    case 'lobby':
      return 'Lobby';
    case 'drafting':
      return 'Drafting';
    case 'active':
      return 'Active';
    case 'completed':
      return 'Completed';
    case 'archived':
      return 'Archived';
    default:
      return status;
  }
}

export default function RoomLayout({ children }: { children: React.ReactNode }) {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const pathname = usePathname();
  const { getSessionForRoom, loadSession, isLoading: sessionLoading } = useSession(code);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [copied, setCopied] = useState(false);

  // Load session on mount
  useEffect(() => {
    if (sessionLoading) return;
    const session = getSessionForRoom(code);
    if (!session?.token) {
      router.replace(`/join/${code}`);
    } else {
      loadSession(code);
      setSessionChecked(true);
    }
  }, [code, getSessionForRoom, loadSession, router, sessionLoading]);

  const { room, isLoading: roomLoading } = useRoom(code);

  const navItems: NavItem[] = [
    {
      label: 'Lobby',
      href: `/room/${code}`,
      icon: <Home className="h-4 w-4" />,
      showWhen: ['lobby', 'drafting', 'active', 'completed'],
    },
    {
      label: 'Draft',
      href: `/room/${code}/draft`,
      icon: <LayoutGrid className="h-4 w-4" />,
      showWhen: ['drafting', 'active', 'completed'],
    },
    {
      label: 'Picks',
      href: `/room/${code}/picks`,
      icon: <Target className="h-4 w-4" />,
      showWhen: ['active', 'completed'],
    },
    {
      label: 'Matches',
      href: `/room/${code}/matches`,
      icon: <Swords className="h-4 w-4" />,
      showWhen: ['active', 'completed'],
    },
    {
      label: 'Trades',
      href: `/room/${code}/trades`,
      icon: <ArrowLeftRight className="h-4 w-4" />,
      showWhen: ['active', 'completed'],
    },
  ];

  const visibleNav = room
    ? navItems.filter((item) => item.showWhen.includes(room.status))
    : navItems.filter((item) => item.showWhen.includes('lobby'));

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

  if (!sessionChecked || sessionLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="space-y-4 text-center">
          <Skeleton className="h-8 w-48 mx-auto" />
          <Skeleton className="h-4 w-32 mx-auto" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        {/* Alliance gradient bar */}
        <div className="h-0.5 bg-gradient-to-r from-frc-blue via-frc-amber to-frc-red" />
        <div className="mx-auto max-w-7xl px-4">
          <div className="flex h-14 items-center justify-between">
            {/* Left: Room info */}
            <div className="flex items-center gap-3">
              <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                <Image src="/first-logo.svg" alt="FIRST" width={24} height={24} />
              </Link>

              <div className="hidden sm:block h-6 w-px bg-border" />

              <div className="flex items-center gap-2">
                {roomLoading ? (
                  <Skeleton className="h-5 w-32" />
                ) : (
                  <span className="font-semibold text-sm truncate max-w-[200px]">
                    {room?.name ?? code}
                  </span>
                )}

                <Button
                  variant="ghost"
                  size="xs"
                  className="gap-1 font-mono text-muted-foreground"
                  onClick={handleCopyCode}
                >
                  {code}
                  {copied ? (
                    <Check className="h-3 w-3 text-frc-green" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </Button>

                {room && (
                  <Badge className={cn('text-xs', getStatusColor(room.status))}>
                    {getStatusLabel(room.status)}
                  </Badge>
                )}
              </div>
            </div>

            {/* Right: Nav links */}
            <nav className="flex items-center gap-1">
              {visibleNav.map((item) => {
                const isActive =
                  item.href === `/room/${code}`
                    ? pathname === `/room/${code}`
                    : pathname.startsWith(item.href);

                return (
                  <Link key={item.href} href={item.href}>
                    <Button
                      variant={isActive ? 'secondary' : 'ghost'}
                      size="sm"
                      className={cn(
                        'gap-1.5 text-xs',
                        isActive
                          ? 'text-secondary-foreground'
                          : 'text-muted-foreground'
                      )}
                    >
                      {item.icon}
                      <span className="hidden md:inline">{item.label}</span>
                    </Button>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      </header>

      {/* Page content */}
      <main className="flex-1 relative">
        {/* Room background decorations */}
        <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
          {/* Isometric grid pattern */}
          <svg className="absolute inset-0 w-full h-full opacity-[0.06]" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="iso-grid" width="56" height="32" patternUnits="userSpaceOnUse">
                <path d="M28 0 L56 16 L28 32 L0 16 Z" fill="none" stroke="white" strokeWidth="0.5" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#iso-grid)" />
          </svg>

          {/* Alliance side split glow */}
          <div
            className="absolute inset-0 opacity-[0.08]"
            style={{ background: 'linear-gradient(90deg, rgba(0,102,179,0.3) 0%, transparent 40%, transparent 60%, rgba(237,28,36,0.3) 100%)' }}
          />

          {/* Top edge glow */}
          <div
            className="absolute top-0 left-0 right-0 h-32 opacity-[0.10]"
            style={{ background: 'linear-gradient(180deg, rgba(0,102,179,0.3) 0%, rgba(212,168,75,0.15) 50%, transparent 100%)' }}
          />

          {/* Tournament bracket — top left (blue) */}
          <svg className="absolute top-20 left-4 w-48 h-48 opacity-[0.08] hidden lg:block" viewBox="0 0 200 200" fill="none" stroke="#0066B3" strokeWidth="1" xmlns="http://www.w3.org/2000/svg">
            <path d="M10 30 H40 V70 H60" strokeLinecap="round" />
            <path d="M10 90 H40 V70" strokeLinecap="round" />
            <path d="M10 130 H40 V170 H60" strokeLinecap="round" />
            <path d="M10 190 H40 V170" strokeLinecap="round" />
            <path d="M60 70 H80 V120 H100" strokeLinecap="round" />
            <path d="M60 170 H80 V120" strokeLinecap="round" />
            <circle cx="60" cy="70" r="3" fill="#0066B3" />
            <circle cx="60" cy="170" r="3" fill="#0066B3" />
            <circle cx="100" cy="120" r="3" fill="#D4A84B" />
          </svg>

          {/* Tournament bracket — bottom right (red) */}
          <svg className="absolute bottom-4 right-4 w-48 h-48 opacity-[0.08] rotate-180 hidden lg:block" viewBox="0 0 200 200" fill="none" stroke="#ED1C24" strokeWidth="1" xmlns="http://www.w3.org/2000/svg">
            <path d="M10 30 H40 V70 H60" strokeLinecap="round" />
            <path d="M10 90 H40 V70" strokeLinecap="round" />
            <path d="M10 130 H40 V170 H60" strokeLinecap="round" />
            <path d="M10 190 H40 V170" strokeLinecap="round" />
            <path d="M60 70 H80 V120 H100" strokeLinecap="round" />
            <path d="M60 170 H80 V120" strokeLinecap="round" />
            <circle cx="60" cy="70" r="3" fill="#ED1C24" />
            <circle cx="60" cy="170" r="3" fill="#ED1C24" />
            <circle cx="100" cy="120" r="3" fill="#D4A84B" />
          </svg>

          {/* Floating particles */}
          <div className="absolute inset-0 overflow-hidden">
            {[
              { left: '10%', delay: '0s', dur: '25s', size: 2, color: '#0066B3' },
              { left: '25%', delay: '5s', dur: '30s', size: 1.5, color: '#ED1C24' },
              { left: '40%', delay: '12s', dur: '22s', size: 2, color: '#D4A84B' },
              { left: '55%', delay: '3s', dur: '28s', size: 1, color: '#ffffff' },
              { left: '70%', delay: '8s', dur: '35s', size: 2.5, color: '#0066B3' },
              { left: '85%', delay: '15s', dur: '20s', size: 1.5, color: '#ED1C24' },
            ].map((p, i) => (
              <div
                key={i}
                className="absolute rounded-full"
                style={{
                  left: p.left,
                  bottom: '-10px',
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  backgroundColor: p.color,
                  opacity: 0,
                  animation: `float-up ${p.dur} ${p.delay} linear infinite`,
                }}
              />
            ))}
            {/* Additional particles — hidden on mobile */}
            {[
              { left: '15%', delay: '20s', dur: '32s', size: 1, color: '#D4A84B' },
              { left: '60%', delay: '10s', dur: '27s', size: 2, color: '#ffffff' },
              { left: '90%', delay: '7s', dur: '24s', size: 1.5, color: '#0066B3' },
              { left: '35%', delay: '18s', dur: '29s', size: 2, color: '#ED1C24' },
              { left: '50%', delay: '2s', dur: '33s', size: 1, color: '#D4A84B' },
              { left: '78%', delay: '14s', dur: '26s', size: 1.5, color: '#ffffff' },
            ].map((p, i) => (
              <div
                key={`md-${i}`}
                className="absolute rounded-full hidden md:block"
                style={{
                  left: p.left,
                  bottom: '-10px',
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  backgroundColor: p.color,
                  opacity: 0,
                  animation: `float-up ${p.dur} ${p.delay} linear infinite`,
                }}
              />
            ))}
          </div>

          {/* Noise texture */}
          <div
            className="absolute inset-0 pointer-events-none opacity-[0.04]"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
              backgroundRepeat: 'repeat',
              backgroundSize: '256px 256px',
            }}
          />
        </div>

        {children}
      </main>
    </div>
  );
}
