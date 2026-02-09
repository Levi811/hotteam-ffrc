import { z } from 'zod/v4';
import { createServerClient } from '@/lib/supabase/server';
import { TeamsQuerySchema } from '@/lib/validation';

export async function GET(request: Request): Promise<Response> {
  try {
    const { searchParams } = new URL(request.url);
    const query = TeamsQuerySchema.parse(Object.fromEntries(searchParams));

    const supabase = createServerClient();

    const year = query.year ?? new Date().getFullYear();
    const sort = query.sort ?? 'team_number';
    const order = query.order ?? 'asc';

    const { data: teams, error } = await supabase
      .from('teams_cache')
      .select('*')
      .eq('season_year', year)
      .order(sort, { ascending: order === 'asc' });

    if (error) {
      return Response.json(
        { success: false, error: 'Failed to fetch teams', details: error.message },
        { status: 500 }
      );
    }

    return Response.json({
      success: true,
      data: teams ?? [],
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { success: false, error: 'Invalid query parameters', details: error.issues },
        { status: 400 }
      );
    }
    console.error('GET /api/teams error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
