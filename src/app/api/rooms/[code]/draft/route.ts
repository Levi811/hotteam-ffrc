import { createServerClient } from '@/lib/supabase/server';
import { verifySession, unauthorizedResponse, forbiddenResponse } from '@/lib/auth/session';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> }
): Promise<Response> {
  try {
    const { code } = await params;

    const session = await verifySession(request);
    if (!session) {
      return unauthorizedResponse();
    }

    if (session.roomCode !== code) {
      return forbiddenResponse('You do not belong to this room');
    }

    const supabase = createServerClient();

    // Get the room's season year
    const { data: room, error: roomError } = await supabase
      .from('rooms')
      .select('season_year')
      .eq('id', session.roomId)
      .single();

    if (roomError || !room) {
      return Response.json(
        { success: false, error: 'Room not found' },
        { status: 404 }
      );
    }

    // Get draft record
    const { data: draft, error: draftError } = await supabase
      .from('drafts')
      .select('*')
      .eq('room_id', session.roomId)
      .single();

    if (draftError && draftError.code !== 'PGRST116') {
      // PGRST116 = no rows returned, which is fine (draft not started)
      return Response.json(
        { success: false, error: 'Failed to fetch draft', details: draftError.message },
        { status: 500 }
      );
    }

    // Get all draft picks
    const { data: picks, error: picksError } = await supabase
      .from('draft_picks')
      .select('*')
      .eq('draft_id', draft?.id ?? '')
      .order('pick_number', { ascending: true });

    if (picksError && draft) {
      return Response.json(
        { success: false, error: 'Failed to fetch picks', details: picksError.message },
        { status: 500 }
      );
    }

    // Get all available teams (teams_cache minus already drafted teams for this room)
    const { data: allTeams, error: teamsError } = await supabase
      .from('teams_cache')
      .select('team_number, nickname, team_key, city, state_prov, win_percentage, epa_total, epa_recent, event_wins, event_losses, event_ties, total_matches_played')
      .eq('season_year', room.season_year as number)
      .order('team_number', { ascending: true });

    if (teamsError) {
      return Response.json(
        { success: false, error: 'Failed to fetch teams', details: teamsError.message },
        { status: 500 }
      );
    }

    // Get drafted team numbers for this room
    const { data: draftedTeams, error: draftedError } = await supabase
      .from('player_teams')
      .select('team_number')
      .eq('room_id', session.roomId);

    if (draftedError) {
      return Response.json(
        { success: false, error: 'Failed to fetch drafted teams', details: draftedError.message },
        { status: 500 }
      );
    }

    const draftedNumbers = new Set(
      (draftedTeams ?? []).map((t) => t.team_number as number)
    );

    const availableTeams = (allTeams ?? []).filter(
      (t) => !draftedNumbers.has(t.team_number as number)
    );

    return Response.json({
      success: true,
      data: {
        draft: draft ?? null,
        picks: picks ?? [],
        availableTeams,
      },
    });
  } catch (error) {
    console.error('GET /api/rooms/[code]/draft error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
