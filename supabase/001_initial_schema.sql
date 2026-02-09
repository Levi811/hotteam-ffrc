-- FRC Fantasy Draft - Initial Schema
-- Run this in the Supabase SQL editor

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- TABLES
-- ============================================

-- 1. Rooms
CREATE TABLE rooms (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code VARCHAR(6) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  owner_player_id UUID, -- set after first player joins
  season_year INTEGER NOT NULL DEFAULT 2025,
  status VARCHAR(20) NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby', 'drafting', 'active', 'completed', 'archived')),
  settings JSONB NOT NULL DEFAULT '{
    "maxPlayers": 12,
    "teamsPerPlayer": 5,
    "draftTimerSeconds": 60,
    "allowTrades": true,
    "matchesPerWeek": 1,
    "picksPerWeek": 2
  }'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Players
CREATE TABLE players (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  display_name VARCHAR(30) NOT NULL,
  session_token VARCHAR(64) UNIQUE NOT NULL,
  is_owner BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  draft_position INTEGER,
  wins INTEGER NOT NULL DEFAULT 0,
  losses INTEGER NOT NULL DEFAULT 0,
  draws INTEGER NOT NULL DEFAULT 0,
  total_score NUMERIC(10, 4) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(room_id, display_name)
);

-- Add owner FK after players table exists
ALTER TABLE rooms ADD CONSTRAINT fk_rooms_owner FOREIGN KEY (owner_player_id) REFERENCES players(id) ON DELETE SET NULL;

-- 3. Teams Cache
CREATE TABLE teams_cache (
  team_number INTEGER NOT NULL,
  team_key VARCHAR(20) NOT NULL,
  nickname VARCHAR(255),
  city VARCHAR(100),
  state_prov VARCHAR(50),
  season_year INTEGER NOT NULL,
  event_wins INTEGER NOT NULL DEFAULT 0,
  event_losses INTEGER NOT NULL DEFAULT 0,
  event_ties INTEGER NOT NULL DEFAULT 0,
  total_matches_played INTEGER NOT NULL DEFAULT 0,
  win_percentage NUMERIC(5, 4) NOT NULL DEFAULT 0,
  epa_total NUMERIC(10, 4),
  epa_recent NUMERIC(10, 4),
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (team_number, season_year)
);

-- 4. Drafts
CREATE TABLE drafts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id UUID UNIQUE NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'paused', 'completed')),
  total_rounds INTEGER NOT NULL,
  current_round INTEGER NOT NULL DEFAULT 1,
  current_pick_number INTEGER NOT NULL DEFAULT 1,
  current_player_id UUID REFERENCES players(id),
  draft_order UUID[] NOT NULL DEFAULT '{}',
  pick_deadline TIMESTAMPTZ,
  timer_seconds INTEGER NOT NULL DEFAULT 60,
  pick_lock_token VARCHAR(64),
  pick_lock_expires TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Draft Picks
CREATE TABLE draft_picks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  draft_id UUID NOT NULL REFERENCES drafts(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  team_number INTEGER NOT NULL,
  round_number INTEGER NOT NULL,
  pick_number INTEGER NOT NULL,
  pick_type VARCHAR(20) NOT NULL DEFAULT 'manual' CHECK (pick_type IN ('manual', 'auto', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(draft_id, pick_number),
  UNIQUE(draft_id, team_number)
);

-- 6. Player Teams
CREATE TABLE player_teams (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  team_number INTEGER NOT NULL,
  acquired_via VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (acquired_via IN ('draft', 'trade', 'reassign')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(room_id, team_number)
);

-- 7. Weekly Picks
CREATE TABLE weekly_picks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  week_number INTEGER NOT NULL,
  team_numbers INTEGER[] NOT NULL,
  locked BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(room_id, player_id, week_number),
  CHECK (array_length(team_numbers, 1) = 2)
);

-- 8. Matches
CREATE TABLE matches (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  week_number INTEGER NOT NULL,
  player1_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  player2_id UUID REFERENCES players(id) ON DELETE CASCADE, -- null = bye
  player1_team_numbers INTEGER[] NOT NULL DEFAULT '{}',
  player2_team_numbers INTEGER[] NOT NULL DEFAULT '{}',
  player1_score NUMERIC(10, 4),
  player2_score NUMERIC(10, 4),
  player1_epa_sum NUMERIC(10, 4),
  player2_epa_sum NUMERIC(10, 4),
  winner_id UUID REFERENCES players(id),
  status VARCHAR(20) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'picks_locked', 'scored', 'final')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Trades
CREATE TABLE trades (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  proposer_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  proposer_team_numbers INTEGER[] NOT NULL,
  receiver_team_numbers INTEGER[] NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled', 'expired')),
  message TEXT,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Events Cache
CREATE TABLE events_cache (
  event_key VARCHAR(20) PRIMARY KEY,
  season_year INTEGER NOT NULL,
  name VARCHAR(255) NOT NULL,
  week INTEGER,
  start_date DATE,
  end_date DATE,
  district_key VARCHAR(20),
  event_type INTEGER,
  city VARCHAR(100),
  state_prov VARCHAR(50),
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Week Schedule
CREATE TABLE week_schedule (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  week_number INTEGER NOT NULL,
  frc_week INTEGER NOT NULL,
  label VARCHAR(100) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  picks_deadline TIMESTAMPTZ NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'picks_open', 'locked', 'scoring', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(room_id, week_number)
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX idx_rooms_code ON rooms(code);
CREATE INDEX idx_rooms_status ON rooms(status);
CREATE INDEX idx_players_room_id ON players(room_id);
CREATE INDEX idx_players_session_token ON players(session_token);
CREATE INDEX idx_teams_cache_season ON teams_cache(season_year);
CREATE INDEX idx_teams_cache_win_pct ON teams_cache(season_year, win_percentage DESC);
CREATE INDEX idx_drafts_room_id ON drafts(room_id);
CREATE INDEX idx_draft_picks_draft_id ON draft_picks(draft_id);
CREATE INDEX idx_player_teams_player_id ON player_teams(player_id);
CREATE INDEX idx_player_teams_room_id ON player_teams(room_id);
CREATE INDEX idx_weekly_picks_room_week ON weekly_picks(room_id, week_number);
CREATE INDEX idx_matches_room_week ON matches(room_id, week_number);
CREATE INDEX idx_trades_room_id ON trades(room_id);
CREATE INDEX idx_trades_receiver ON trades(receiver_id, status);
CREATE INDEX idx_events_cache_season ON events_cache(season_year);
CREATE INDEX idx_week_schedule_room ON week_schedule(room_id);

-- ============================================
-- TRIGGERS
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_rooms_updated_at BEFORE UPDATE ON rooms
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER tr_players_updated_at BEFORE UPDATE ON players
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER tr_drafts_updated_at BEFORE UPDATE ON drafts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER tr_weekly_picks_updated_at BEFORE UPDATE ON weekly_picks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER tr_matches_updated_at BEFORE UPDATE ON matches
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER tr_trades_updated_at BEFORE UPDATE ON trades
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- FUNCTIONS
-- ============================================

-- Atomic trade execution: swap teams between players and cancel conflicting trades
CREATE OR REPLACE FUNCTION execute_trade(trade_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  v_trade trades%ROWTYPE;
  v_team_number INTEGER;
BEGIN
  -- Get and lock the trade
  SELECT * INTO v_trade FROM trades WHERE id = trade_id AND status = 'pending' FOR UPDATE;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  -- Transfer proposer's teams to receiver
  FOREACH v_team_number IN ARRAY v_trade.proposer_team_numbers LOOP
    UPDATE player_teams
    SET player_id = v_trade.receiver_id, acquired_via = 'trade'
    WHERE room_id = v_trade.room_id AND team_number = v_team_number AND player_id = v_trade.proposer_id;
  END LOOP;

  -- Transfer receiver's teams to proposer
  FOREACH v_team_number IN ARRAY v_trade.receiver_team_numbers LOOP
    UPDATE player_teams
    SET player_id = v_trade.proposer_id, acquired_via = 'trade'
    WHERE room_id = v_trade.room_id AND team_number = v_team_number AND player_id = v_trade.receiver_id;
  END LOOP;

  -- Mark this trade as accepted
  UPDATE trades SET status = 'accepted', updated_at = NOW() WHERE id = trade_id;

  -- Cancel any conflicting pending trades involving the same teams
  UPDATE trades
  SET status = 'cancelled', updated_at = NOW()
  WHERE room_id = v_trade.room_id
    AND id != trade_id
    AND status = 'pending'
    AND (
      -- Trades involving any of the swapped teams
      proposer_team_numbers && (v_trade.proposer_team_numbers || v_trade.receiver_team_numbers)
      OR receiver_team_numbers && (v_trade.proposer_team_numbers || v_trade.receiver_team_numbers)
    );

  -- Delete weekly picks that reference traded teams (force re-pick)
  DELETE FROM weekly_picks
  WHERE room_id = v_trade.room_id
    AND locked = false
    AND (
      (player_id = v_trade.proposer_id AND team_numbers && v_trade.proposer_team_numbers)
      OR (player_id = v_trade.receiver_id AND team_numbers && v_trade.receiver_team_numbers)
    );

  RETURN true;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE draft_picks ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE weekly_picks ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE trades ENABLE ROW LEVEL SECURITY;
ALTER TABLE events_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE week_schedule ENABLE ROW LEVEL SECURITY;

-- Permissive policies - auth is handled at the API layer via session tokens
-- These allow the service role key and anon key to access data
CREATE POLICY "Allow all for service role" ON rooms FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for service role" ON players FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for service role" ON teams_cache FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for service role" ON drafts FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for service role" ON draft_picks FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for service role" ON player_teams FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for service role" ON weekly_picks FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for service role" ON matches FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for service role" ON trades FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for service role" ON events_cache FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for service role" ON week_schedule FOR ALL USING (true) WITH CHECK (true);

-- ============================================
-- REALTIME
-- ============================================

ALTER PUBLICATION supabase_realtime ADD TABLE rooms;
ALTER PUBLICATION supabase_realtime ADD TABLE players;
ALTER PUBLICATION supabase_realtime ADD TABLE drafts;
ALTER PUBLICATION supabase_realtime ADD TABLE draft_picks;
ALTER PUBLICATION supabase_realtime ADD TABLE player_teams;
ALTER PUBLICATION supabase_realtime ADD TABLE weekly_picks;
ALTER PUBLICATION supabase_realtime ADD TABLE matches;
ALTER PUBLICATION supabase_realtime ADD TABLE trades;
