import { createServerClient } from '@/lib/supabase/server';
import { syncMichiganTeams, syncEvents } from '@/lib/tba/sync';

interface SyncResult {
  roomId: string;
  roomCode: string;
  seasonYear: number;
  teamsSynced: number;
  eventsSynced: number;
  error: string | null;
}

export async function POST(request: Request): Promise<Response> {
  try {
    // Verify cron secret
    const cronSecret = request.headers.get('x-cron-secret');
    if (!cronSecret || cronSecret !== process.env.CRON_SECRET) {
      return Response.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const supabase = createServerClient();

    // Get all active rooms (status = 'active' or 'drafting')
    const { data: rooms, error: roomsError } = await supabase
      .from('rooms')
      .select('id, code, season_year')
      .in('status', ['active', 'drafting']);

    if (roomsError) {
      return Response.json(
        { success: false, error: 'Failed to fetch rooms', details: roomsError.message },
        { status: 500 }
      );
    }

    if (!rooms || rooms.length === 0) {
      return Response.json({
        success: true,
        data: {
          message: 'No active rooms to sync',
          results: [],
        },
      });
    }

    // Deduplicate by season year to avoid redundant syncs
    const uniqueYears = new Set<number>();
    const yearToRooms = new Map<number, Array<{ id: string; code: string }>>();

    for (const room of rooms) {
      const year = room.season_year as number;
      uniqueYears.add(year);
      if (!yearToRooms.has(year)) {
        yearToRooms.set(year, []);
      }
      yearToRooms.get(year)!.push({
        id: room.id as string,
        code: room.code as string,
      });
    }

    const results: SyncResult[] = [];

    // Sync each unique year
    for (const year of uniqueYears) {
      let teamsSynced = 0;
      let eventsSynced = 0;
      let syncError: string | null = null;

      try {
        const [teamsResult, eventsResult] = await Promise.all([
          syncMichiganTeams(year),
          syncEvents(year),
        ]);
        teamsSynced = teamsResult.synced;
        eventsSynced = eventsResult.synced;
      } catch (err) {
        syncError = err instanceof Error ? err.message : 'Unknown sync error';
        console.error(`Sync failed for year ${year}:`, err);
      }

      // Record results for all rooms with this season year
      const roomsForYear = yearToRooms.get(year) ?? [];
      for (const room of roomsForYear) {
        results.push({
          roomId: room.id,
          roomCode: room.code,
          seasonYear: year,
          teamsSynced,
          eventsSynced,
          error: syncError,
        });
      }
    }

    const hasErrors = results.some((r) => r.error !== null);

    return Response.json({
      success: !hasErrors,
      data: {
        roomsProcessed: rooms.length,
        yearsSync: uniqueYears.size,
        results,
      },
    });
  } catch (error) {
    console.error('POST /api/cron/sync-stats error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
