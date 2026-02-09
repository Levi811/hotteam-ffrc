'use client';

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, ArrowUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export type SortField = 'team_number' | 'win_percentage' | 'epa_total' | 'nickname';
export type SortOrder = 'asc' | 'desc';

interface TeamFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  sortField: SortField;
  sortOrder: SortOrder;
  onSortChange: (field: SortField) => void;
}

export function TeamFilters({
  search,
  onSearchChange,
  sortField,
  sortOrder,
  onSortChange,
}: TeamFiltersProps) {
  const sortButtons: { field: SortField; label: string }[] = [
    { field: 'epa_total', label: 'EPA' },
    { field: 'win_percentage', label: 'Win%' },
    { field: 'team_number', label: 'Team#' },
    { field: 'nickname', label: 'Name' },
  ];

  return (
    <div className="flex flex-col sm:flex-row gap-3">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search teams..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-9"
        />
      </div>
      <div className="flex gap-1">
        {sortButtons.map(({ field, label }) => (
          <Button
            key={field}
            variant={sortField === field ? 'default' : 'outline'}
            size="sm"
            onClick={() => onSortChange(field)}
            className={cn('gap-1 text-xs', sortField === field && 'bg-frc-blue hover:bg-frc-blue/90')}
          >
            {label}
            {sortField === field && (
              <ArrowUpDown className="h-3 w-3" />
            )}
          </Button>
        ))}
      </div>
    </div>
  );
}
