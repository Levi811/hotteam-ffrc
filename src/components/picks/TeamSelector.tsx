'use client';

import { TeamCard } from '@/components/draft/TeamCard';
import type { TeamCache } from '@/types/team';

interface TeamSelectorProps {
  teams: TeamCache[];
  selectedTeamNumbers: number[];
  onToggle: (teamNumber: number) => void;
  maxSelections: number;
  disabled?: boolean;
}

export function TeamSelector({
  teams,
  selectedTeamNumbers,
  onToggle,
  maxSelections,
  disabled,
}: TeamSelectorProps) {
  const isMaxed = selectedTeamNumbers.length >= maxSelections;

  return (
    <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
      {teams.map((team) => {
        const isSelected = selectedTeamNumbers.includes(team.team_number);
        const isDisabled = disabled || (!isSelected && isMaxed);

        return (
          <TeamCard
            key={team.team_number}
            team={team}
            selected={isSelected}
            disabled={isDisabled}
            onClick={() => onToggle(team.team_number)}
            compact
          />
        );
      })}
    </div>
  );
}
