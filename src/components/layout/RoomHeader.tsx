'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Copy, Check, Bot, Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { RoomStatus } from '@/types/room';

interface RoomHeaderProps {
  roomName: string;
  roomCode: string;
  status: RoomStatus;
}

const statusLabels: Record<RoomStatus, { label: string; color: string }> = {
  lobby: { label: 'Lobby', color: 'bg-amber-500/10 text-amber-500 border-amber-500/30' },
  drafting: { label: 'Drafting', color: 'bg-frc-blue/10 text-frc-blue border-frc-blue/30' },
  active: { label: 'Active', color: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30' },
  completed: { label: 'Completed', color: 'bg-gray-500/10 text-gray-400 border-gray-500/30' },
  archived: { label: 'Archived', color: 'bg-gray-500/10 text-gray-500 border-gray-500/30' },
};

export function RoomHeader({ roomName, roomCode, status }: RoomHeaderProps) {
  const [copied, setCopied] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  const basePath = `/room/${roomCode}`;

  const navItems = [
    { href: basePath, label: 'Lobby', show: true },
    { href: `${basePath}/draft`, label: 'Draft', show: status !== 'lobby' },
    { href: `${basePath}/picks`, label: 'Picks', show: status === 'active' || status === 'completed' },
    { href: `${basePath}/matches`, label: 'Matches', show: status === 'active' || status === 'completed' },
    { href: `${basePath}/trades`, label: 'Trades', show: status === 'active' },
  ];

  const handleCopy = async () => {
    await navigator.clipboard.writeText(roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const statusConfig = statusLabels[status];

  return (
    <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between h-14">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-frc-blue" />
              <span className="font-bold text-sm hidden sm:block">FRC Fantasy</span>
            </Link>
            <span className="text-muted-foreground">/</span>
            <span className="font-medium text-sm truncate max-w-[150px]">{roomName}</span>
            <Badge variant="outline" className={cn('text-xs hidden sm:inline-flex', statusConfig.color)}>
              {statusConfig.label}
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCopy}
              className="font-mono text-xs gap-1"
            >
              {roomCode}
              {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
            </Button>

            {/* Mobile menu toggle */}
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-1 -mb-px">
          {navItems.filter((item) => item.show).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'px-3 py-2 text-sm font-medium border-b-2 transition-colors',
                pathname === item.href
                  ? 'border-frc-blue text-frc-blue'
                  : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>

      {/* Mobile nav */}
      {mobileMenuOpen && (
        <nav className="md:hidden border-t border-border p-2">
          {navItems.filter((item) => item.show).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className={cn(
                'block px-3 py-2 rounded-md text-sm',
                pathname === item.href
                  ? 'bg-frc-blue/10 text-frc-blue'
                  : 'text-muted-foreground hover:bg-muted'
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
