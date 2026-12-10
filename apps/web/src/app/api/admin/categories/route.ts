import { NextRequest, NextResponse } from 'next/server';
import { requireAdminForRoute } from '@/lib/admin';
import { ApiError } from '@/lib/admin-posts';
import {
  createCategory,
  listCategories,
  validateCategoryInput,
} from '@/lib/admin-categories';

function errorResponse(err: unknown) {
  if (err instanceof ApiError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  console.error('[api/admin/categories]', err);
  return NextResponse.json({ error: 'Unexpected server error.' }, { status: 500 });
}

export const dynamic = 'force-dynamic';

export async function GET() {
  const gated = await requireAdminForRoute();
  if ('response' in gated) return gated.response;
  try {
    const categories = await listCategories(gated.session.supabase);
    return NextResponse.json({ categories });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  const gated = await requireAdminForRoute();
  if ('response' in gated) return gated.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const validated = validateCategoryInput(body, 'create');
  if ('errors' in validated) {
    return NextResponse.json({ error: validated.errors.join(' ') }, { status: 400 });
  }

  try {
    const category = await createCategory(gated.session.supabase, validated);
    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
