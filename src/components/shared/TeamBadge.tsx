'use client';

import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface TeamBadgeProps {
  teamNumber: number;
  nickname?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function TeamBadge({ teamNumber, nickname, size = 'md', className }: TeamBadgeProps) {
  const sizeClasses = {
    sm: 'text-xs px-1.5 py-0.5',
    md: 'text-sm px-2 py-1',
    lg: 'text-base px-3 py-1.5',
  };

  return (
    <Badge
      variant="outline"
      className={cn(
        'font-mono border-frc-blue/50 text-frc-blue bg-frc-blue/10',
        sizeClasses[size],
        className
      )}
    >
      {teamNumber}
      {nickname && <span className="ml-1 font-sans text-muted-foreground">· {nickname}</span>}
    </Badge>
  );
}
