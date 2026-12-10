import { NextRequest, NextResponse } from 'next/server';
import { requireAdminForRoute } from '@/lib/admin';
import { ApiError } from '@/lib/admin-posts';
import { deleteTag, updateTag, validateTagInput } from '@/lib/admin-tags';

function errorResponse(err: unknown) {
  if (err instanceof ApiError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  console.error('[api/admin/tags/:id]', err);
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

  const validated = validateTagInput(body, 'update');
  if ('errors' in validated) {
    return NextResponse.json({ error: validated.errors.join(' ') }, { status: 400 });
  }

  try {
    const tag = await updateTag(gated.session.supabase, id, validated);
    return NextResponse.json({ tag });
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
    await deleteTag(gated.session.supabase, id);
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return errorResponse(err);
  }
}
