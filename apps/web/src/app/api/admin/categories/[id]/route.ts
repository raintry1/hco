import { NextRequest, NextResponse } from 'next/server';
import { requireAdminForRoute } from '@/lib/admin';
import { ApiError } from '@/lib/admin-posts';
import {
  deleteCategory,
  updateCategory,
  validateCategoryInput,
} from '@/lib/admin-categories';

function errorResponse(err: unknown) {
  if (err instanceof ApiError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  console.error('[api/admin/categories/:id]', err);
  return NextResponse.json({ error: 'Unexpected server error.' }, { status: 500 });
}

export const dynamic = 'force-dynamic';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const gated = await requireAdminForRoute();
  if ('response' in gated) return gated.response;

  const { id } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const validated = validateCategoryInput(body, 'update');
  if ('errors' in validated) {
    return NextResponse.json({ error: validated.errors.join(' ') }, { status: 400 });
  }

  try {
    const category = await updateCategory(gated.session.supabase, id, validated);
    return NextResponse.json({ category });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const gated = await requireAdminForRoute();
  if ('response' in gated) return gated.response;

  const { id } = await params;

  try {
    await deleteCategory(gated.session.supabase, id);
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return errorResponse(err);
  }
}
