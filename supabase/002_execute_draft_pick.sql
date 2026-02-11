-- Atomic draft pick execution
-- Wraps: insert draft_pick + insert player_teams + advance draft state
-- in a single transaction with row-level locking.
--
-- Returns JSONB with the pick data and next state, or raises an exception on failure.
-- Run this in the Supabase SQL editor to deploy the function.

CREATE OR REPLACE FUNCTION execute_draft_pick(
  p_room_id UUID,
  p_player_id UUID,
  p_team_number INTEGER
)
RETURNS JSONB AS $$
DECLARE
  v_draft drafts%ROWTYPE;
  v_pick_number INTEGER;
  v_round INTEGER;
  v_total_players INTEGER;
  v_total_picks INTEGER;
  v_draft_complete BOOLEAN;
  v_next_player_id UUID;
  v_next_pick_number INTEGER;
  v_next_round INTEGER;
  v_next_deadline TIMESTAMPTZ;
  v_is_reversed BOOLEAN;
  v_index INTEGER;
  v_pick_id UUID;
BEGIN
  -- Lock the draft row for this room (serializes all picks)
  SELECT * INTO v_draft
  FROM drafts
  WHERE room_id = p_room_id AND status = 'active'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No active draft found for this room';
  END IF;

  -- Verify it is this player's turn
  IF v_draft.current_player_id != p_player_id THEN
    RAISE EXCEPTION 'It is not your turn to pick';
  END IF;

  -- Check deadline (server-side enforcement)
  IF v_draft.pick_deadline IS NOT NULL AND v_draft.pick_deadline < NOW() THEN
    RAISE EXCEPTION 'Pick timer has expired';
  END IF;

  -- Verify team is not already drafted in this room
  IF EXISTS (
    SELECT 1 FROM player_teams
    WHERE room_id = p_room_id AND team_number = p_team_number
  ) THEN
    RAISE EXCEPTION 'This team has already been drafted';
  END IF;

  v_pick_number := v_draft.current_pick_number;
  v_total_players := array_length(v_draft.draft_order, 1);
  v_round := CEIL(v_pick_number::NUMERIC / v_total_players);
  v_total_picks := v_total_players * v_draft.total_rounds;

  -- Insert draft pick
  INSERT INTO draft_picks (draft_id, player_id, team_number, round_number, pick_number, pick_type)
  VALUES (v_draft.id, p_player_id, p_team_number, v_round, v_pick_number, 'manual')
  RETURNING id INTO v_pick_id;

  -- Insert player_teams record
  INSERT INTO player_teams (player_id, room_id, team_number, acquired_via)
  VALUES (p_player_id, p_room_id, p_team_number, 'draft');

  -- Calculate next state
  v_next_pick_number := v_pick_number + 1;
  v_draft_complete := v_next_pick_number > v_total_picks;

  IF v_draft_complete THEN
    -- Draft is complete
    UPDATE drafts
    SET status = 'completed',
        current_pick_number = v_next_pick_number,
        current_player_id = NULL,
        pick_deadline = NULL,
        pick_lock_token = NULL,
        pick_lock_expires = NULL,
        updated_at = NOW()
    WHERE room_id = p_room_id;

    UPDATE rooms SET status = 'active' WHERE id = p_room_id;

    RETURN jsonb_build_object(
      'pickId', v_pick_id,
      'pickNumber', v_pick_number,
      'round', v_round,
      'teamNumber', p_team_number,
      'draftComplete', true,
      'nextPlayerId', NULL,
      'nextPickNumber', v_next_pick_number,
      'nextRound', NULL,
      'pickDeadline', NULL
    );
  ELSE
    -- Calculate next player using snake draft logic
    v_next_round := CEIL(v_next_pick_number::NUMERIC / v_total_players);
    v_is_reversed := (v_next_round % 2 = 0);
    v_index := ((v_next_pick_number - 1) % v_total_players);

    IF v_is_reversed THEN
      v_index := v_total_players - 1 - v_index;
    END IF;

    -- draft_order is 1-indexed in Postgres arrays
    v_next_player_id := v_draft.draft_order[v_index + 1];
    v_next_deadline := NOW() + (v_draft.timer_seconds || ' seconds')::INTERVAL;

    UPDATE drafts
    SET current_pick_number = v_next_pick_number,
        current_round = v_next_round,
        current_player_id = v_next_player_id,
        pick_deadline = v_next_deadline,
        pick_lock_token = NULL,
        pick_lock_expires = NULL,
        updated_at = NOW()
    WHERE room_id = p_room_id;

    RETURN jsonb_build_object(
      'pickId', v_pick_id,
      'pickNumber', v_pick_number,
      'round', v_round,
      'teamNumber', p_team_number,
      'draftComplete', false,
      'nextPlayerId', v_next_player_id,
      'nextPickNumber', v_next_pick_number,
      'nextRound', v_next_round,
      'pickDeadline', v_next_deadline
    );
  END IF;
END;
$$ LANGUAGE plpgsql;
