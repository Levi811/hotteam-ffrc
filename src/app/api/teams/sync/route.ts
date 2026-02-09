import { createServerClient } from '@/lib/supabase/server';
import { verifySession } from '@/lib/auth/session';
import { syncMichiganTeams, syncEvents } from '@/lib/tba/sync';

export async function POST(request: Request): Promise<Response> {
  try {
    // Allow either cron secret or owner session
    const cronSecret = request.headers.get('x-cron-secret');
    const isCronAuth = cronSecret === process.env.CRON_SECRET && !!cronSecret;

    if (!isCronAuth) {
      const session = await verifySession(request);
      if (!session) {
        return Response.json(
          { success: false, error: 'Unauthorized' },
          { status: 401 }
        );
      }

      if (!session.isOwner) {
        return Response.json(
          { success: false, error: 'Only room owners can trigger sync' },
          { status: 403 }
        );
      }
    }

    // Parse optional year from body
    let year: number;
    try {
      const body = await request.json();
      year = typeof body.year === 'number' ? body.year : new Date().getFullYear();
    } catch {
      year = new Date().getFullYear();
    }

    if (year < 2000 || year > 2100) {
      return Response.json(
        { success: false, error: 'Year must be between 2000 and 2100' },
        { status: 400 }
      );
    }

    const [teamsResult, eventsResult] = await Promise.allSettled([
      syncMichiganTeams(year),
      syncEvents(year),
    ]);

    const teamsSynced = teamsResult.status === 'fulfilled' ? teamsResult.value.synced : 0;
    const teamsError = teamsResult.status === 'rejected'
      ? (teamsResult.reason instanceof Error ? teamsResult.reason.message : 'Unknown error')
      : null;

    const eventsSynced = eventsResult.status === 'fulfilled' ? eventsResult.value.synced : 0;
    const eventsError = eventsResult.status === 'rejected'
      ? (eventsResult.reason instanceof Error ? eventsResult.reason.message : 'Unknown error')
      : null;

    const hasErrors = teamsError !== null || eventsError !== null;

    return Response.json({
      success: !hasErrors,
      data: {
        year,
        teamsSynced,
        eventsSynced,
        errors: hasErrors
          ? {
              ...(teamsError ? { teams: teamsError } : {}),
              ...(eventsError ? { events: eventsError } : {}),
            }
          : undefined,
      },
    });
  } catch (error) {
    console.error('POST /api/teams/sync error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
