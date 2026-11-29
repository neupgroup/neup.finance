import { NextRequest, NextResponse } from 'next/server';
import { getProjectAccess, canAccess } from '@/server/access';
import { getBooksForProject } from '@/services/books';

// Return one finance account and its current balance for the selected project.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const access = await getProjectAccess(req);
  if (!access || !canAccess(access, 'books.read')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { id } = await params;
  const account = (await getBooksForProject(access.projectId)).find((item) => item.id === id);
  if (!account) return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
  return NextResponse.json(account);
}
