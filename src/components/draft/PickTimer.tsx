'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Clock, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PickTimerProps {
  timeLeft: number | null;
  currentPickerName: string;
  isMyTurn: boolean;
}

export function PickTimer({ timeLeft, currentPickerName, isMyTurn }: PickTimerProps) {
  const isLow = timeLeft !== null && timeLeft <= 10;
  const isCritical = timeLeft !== null && timeLeft <= 5;

  return (
    <div
      className={cn(
        'flex items-center justify-between rounded-lg border p-4',
        isMyTurn ? 'border-frc-blue bg-frc-blue/10' : 'border-border bg-card',
        isCritical && 'border-red-500 bg-red-500/10'
      )}
    >
      <div className="flex items-center gap-3">
        <AnimatePresence mode="wait">
          {isMyTurn ? (
            <motion.div
              key="my-turn"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              className="flex items-center gap-2"
            >
              <Zap className="h-5 w-5 text-frc-amber fill-frc-amber" />
              <span className="font-bold text-frc-amber">Your Turn!</span>
            </motion.div>
          ) : (
            <motion.div
              key="waiting"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2"
            >
              <Clock className="h-5 w-5 text-muted-foreground" />
              <span className="text-muted-foreground">
                Waiting for <span className="font-medium text-foreground">{currentPickerName}</span>
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {timeLeft !== null && (
        <motion.span
          key={timeLeft}
          initial={{ scale: 1.2 }}
          animate={{ scale: 1 }}
          className={cn(
            'text-2xl font-mono font-bold tabular-nums',
            isCritical ? 'text-red-500' : isLow ? 'text-frc-amber' : 'text-foreground'
          )}
        >
          {timeLeft}s
        </motion.span>
      )}
    </div>
  );
}
