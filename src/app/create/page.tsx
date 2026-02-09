'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod/v4';
import { motion } from 'framer-motion';
import { ArrowLeft, Loader2, Sparkles, Settings2, User, Trophy } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { useSession } from '@/hooks/useSession';
import { toast } from 'sonner';

const CreateRoomFormSchema = z.object({
  name: z.string().min(1, 'Room name is required').max(100),
  displayName: z.string().min(1, 'Display name is required').max(30),
  seasonYear: z.number().int().min(2000).max(2100),
  maxPlayers: z.number().int().min(2).max(20),
  teamsPerPlayer: z.number().int().min(2).max(10),
  draftTimerSeconds: z.number().int().min(15).max(300),
  allowTrades: z.boolean(),
});

type CreateRoomFormData = z.infer<typeof CreateRoomFormSchema>;

export default function CreateRoomPage() {
  const router = useRouter();
  const { setSession } = useSession();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CreateRoomFormData>({
    resolver: zodResolver(CreateRoomFormSchema),
    defaultValues: {
      name: '',
      displayName: '',
      seasonYear: 2025,
      maxPlayers: 12,
      teamsPerPlayer: 5,
      draftTimerSeconds: 60,
      allowTrades: true,
    },
  });

  const allowTrades = watch('allowTrades');

  async function onSubmit(data: CreateRoomFormData): Promise<void> {
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: data.name,
          displayName: data.displayName,
          seasonYear: data.seasonYear,
          settings: {
            maxPlayers: data.maxPlayers,
            teamsPerPlayer: data.teamsPerPlayer,
            draftTimerSeconds: data.draftTimerSeconds,
            allowTrades: data.allowTrades,
            matchesPerWeek: 1,
            picksPerWeek: 2,
          },
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to create room');
      }

      setSession(
        result.data.code,
        result.data.sessionToken,
        result.data.playerId,
        true
      );

      toast.success('Room created!');
      router.push(`/room/${result.data.code}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create room');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-lg"
      >
        <Button
          variant="ghost"
          className="mb-4 gap-2 text-muted-foreground"
          onClick={() => router.push('/')}
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-xl">Create a Room</CardTitle>
                <CardDescription>Set up your FRC fantasy league</CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              {/* Basic Info Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <Trophy className="h-4 w-4" />
                  League Info
                </div>

                <div className="space-y-2">
                  <Label htmlFor="name">Room Name</Label>
                  <Input
                    id="name"
                    placeholder="e.g., Michigan Mayhem 2025"
                    {...register('name')}
                  />
                  {errors.name && (
                    <p className="text-sm text-destructive">{errors.name.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="displayName">Your Display Name</Label>
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-muted-foreground shrink-0" />
                    <Input
                      id="displayName"
                      placeholder="e.g., RoboChamp42"
                      {...register('displayName')}
                    />
                  </div>
                  {errors.displayName && (
                    <p className="text-sm text-destructive">{errors.displayName.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="seasonYear">Season Year</Label>
                  <Select
                    defaultValue="2025"
                    onValueChange={(val) => setValue('seasonYear', parseInt(val, 10))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select year" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="2024">2024</SelectItem>
                      <SelectItem value="2025">2025</SelectItem>
                      <SelectItem value="2026">2026</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Separator />

              {/* Settings Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <Settings2 className="h-4 w-4" />
                  Room Settings
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="maxPlayers">Max Players</Label>
                    <Input
                      id="maxPlayers"
                      type="number"
                      min={2}
                      max={20}
                      {...register('maxPlayers', { valueAsNumber: true })}
                    />
                    {errors.maxPlayers && (
                      <p className="text-sm text-destructive">{errors.maxPlayers.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="teamsPerPlayer">Teams Per Player</Label>
                    <Input
                      id="teamsPerPlayer"
                      type="number"
                      min={2}
                      max={10}
                      {...register('teamsPerPlayer', { valueAsNumber: true })}
                    />
                    {errors.teamsPerPlayer && (
                      <p className="text-sm text-destructive">{errors.teamsPerPlayer.message}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="draftTimerSeconds">Draft Timer (seconds)</Label>
                  <Input
                    id="draftTimerSeconds"
                    type="number"
                    min={15}
                    max={300}
                    {...register('draftTimerSeconds', { valueAsNumber: true })}
                  />
                  <p className="text-xs text-muted-foreground">
                    Time each player has to make a draft pick (15-300 seconds)
                  </p>
                  {errors.draftTimerSeconds && (
                    <p className="text-sm text-destructive">{errors.draftTimerSeconds.message}</p>
                  )}
                </div>

                <div className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div>
                    <Label htmlFor="allowTrades" className="cursor-pointer">
                      Allow Trades
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Players can trade teams with each other
                    </p>
                  </div>
                  <button
                    id="allowTrades"
                    type="button"
                    role="switch"
                    aria-checked={allowTrades}
                    onClick={() => setValue('allowTrades', !allowTrades)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                      allowTrades ? 'bg-primary' : 'bg-muted'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-lg ring-0 transition-transform ${
                        allowTrades ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating room...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Create Room
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
