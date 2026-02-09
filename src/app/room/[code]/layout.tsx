'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  Trophy,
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
        <div className="mx-auto max-w-7xl px-4">
          <div className="flex h-14 items-center justify-between">
            {/* Left: Room info */}
            <div className="flex items-center gap-3">
              <Link href="/" className="flex items-center gap-2 text-accent hover:opacity-80 transition-opacity">
                <Trophy className="h-5 w-5" />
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
      <main className="flex-1">
        {children}
      </main>
    </div>
  );
}
