'use client';

import { Wifi, WifiOff } from 'lucide-react';

interface ConnectionBannerProps {
  status: 'connecting' | 'connected' | 'disconnected';
}

export function ConnectionBanner({ status }: ConnectionBannerProps) {
  if (status === 'connected') return null;

  return (
    <div className={`fixed top-0 left-0 right-0 z-[60] text-center py-1.5 text-xs font-medium flex items-center justify-center gap-1.5 ${
      status === 'connecting'
        ? 'bg-frc-amber/90 text-black'
        : 'bg-destructive/90 text-white'
    }`}>
      {status === 'connecting' ? (
        <>
          <Wifi className="h-3 w-3 animate-pulse" />
          Connecting to live updates...
        </>
      ) : (
        <>
          <WifiOff className="h-3 w-3" />
          Connection lost. Reconnecting...
        </>
      )}
    </div>
  );
}
