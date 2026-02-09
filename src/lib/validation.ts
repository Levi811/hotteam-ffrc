import { z } from 'zod/v4';

// ============================================
// Room Schemas
// ============================================

export const RoomSettingsSchema = z.object({
  maxPlayers: z.number().int().min(2).max(20),
  teamsPerPlayer: z.number().int().min(2).max(10),
  draftTimerSeconds: z.number().int().min(15).max(300),
  allowTrades: z.boolean(),
  matchesPerWeek: z.number().int().min(1).max(3),
  picksPerWeek: z.number().int().min(1).max(5),
});

export const CreateRoomSchema = z.object({
  name: z.string().min(1).max(100),
  displayName: z.string().min(1).max(30),
  seasonYear: z.number().int().min(2000).max(2100),
  settings: RoomSettingsSchema.optional(),
});

export const JoinRoomSchema = z.object({
  displayName: z.string().min(1).max(30),
});

export const UpdateSettingsSchema = RoomSettingsSchema.partial();

// ============================================
// Draft Schemas
// ============================================

export const MakePickSchema = z.object({
  teamNumber: z.number().int().positive(),
});

// ============================================
// Weekly Picks Schemas
// ============================================

export const SubmitPicksSchema = z.object({
  weekNumber: z.number().int().positive(),
  teamNumbers: z.array(z.number().int().positive()).length(2),
});

// ============================================
// Match Schemas
// ============================================

export const GenerateMatchesSchema = z.object({
  weekNumber: z.number().int().positive(),
});

export const ScoreMatchesSchema = z.object({
  weekNumber: z.number().int().positive(),
});

// ============================================
// Trade Schemas
// ============================================

export const ProposeTradeSchema = z.object({
  receiverId: z.string().uuid(),
  proposerTeamNumbers: z.array(z.number().int().positive()).min(1),
  receiverTeamNumbers: z.array(z.number().int().positive()).min(1),
  message: z.string().max(500).optional(),
});

export const RespondTradeSchema = z.object({
  action: z.enum(['accept', 'reject']),
});

// ============================================
// Kick Player Schema
// ============================================

export const KickPlayerSchema = z.object({
  playerId: z.string().uuid(),
  teamAction: z.enum(['pool', 'distribute']),
});

// ============================================
// Query Params
// ============================================

export const TeamsQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  sort: z.enum(['team_number', 'win_percentage', 'epa_total', 'nickname']).optional(),
  order: z.enum(['asc', 'desc']).optional(),
});

export const WeekQuerySchema = z.object({
  week: z.coerce.number().int().positive().optional(),
});
