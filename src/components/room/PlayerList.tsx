'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Crown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { PlayerAvatar } from '@/components/shared/PlayerAvatar';
import type { PlayerPublic } from '@/types/player';

interface PlayerListProps {
  players: PlayerPublic[];
  onlinePlayerIds: Set<string>;
  currentPlayerId: string;
}

export function PlayerList({ players, onlinePlayerIds, currentPlayerId }: PlayerListProps) {
  return (
    <div className="space-y-2">
      <AnimatePresence>
        {players.map((player) => (
          <motion.div
            key={player.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="flex items-center gap-3 rounded-lg border border-border p-3"
          >
            <PlayerAvatar
              displayName={player.display_name}
              isOnline={onlinePlayerIds.has(player.id)}
              size="md"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium truncate">
                  {player.display_name}
                </span>
                {player.id === currentPlayerId && (
                  <Badge variant="outline" className="text-xs">You</Badge>
                )}
              </div>
            </div>
            {player.is_owner && (
              <Crown className="h-4 w-4 text-frc-amber shrink-0" />
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
