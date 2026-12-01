import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@neup/core/database/prisma';
import { canAccess, getProjectAccess } from '@/server/access';

type ProjectTax = { id: string; name: string; rate: number };

// Read the tax definitions saved for the selected project.
export async function GET(request: NextRequest) {
  const access = await getProjectAccess(request);
  if (!access || !canAccess(access, 'books.read')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const project = await prisma.project.findUnique({ where: { id: access.projectId }, select: { details: true } });
  const details = project?.details && typeof project.details === 'object' && !Array.isArray(project.details) ? project.details as Record<string, unknown> : {};
  const taxes = Array.isArray(details.taxes) ? details.taxes : [];
  return NextResponse.json(taxes);
}

// Replace the selected project's tax definitions after validating every entry.
export async function PUT(request: NextRequest) {
  const access = await getProjectAccess(request);
  if (!access || !canAccess(access, 'books.write')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const body = await request.json().catch(() => null) as { taxes?: unknown } | null;
  if (!Array.isArray(body?.taxes)) return NextResponse.json({ error: 'Taxes must be an array' }, { status: 400 });
  const taxes: ProjectTax[] = [];
  for (const entry of body.taxes) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return NextResponse.json({ error: 'Invalid tax entry' }, { status: 400 });
    const row = entry as Record<string, unknown>;
    const id = typeof row.id === 'string' ? row.id.trim() : '';
    const name = typeof row.name === 'string' ? row.name.trim() : '';
    const rate = Number(row.rate);
    if (!id || !name || name.length > 80 || !Number.isFinite(rate) || rate < 0 || rate > 100) return NextResponse.json({ error: 'Each tax needs a name and a rate from 0 to 100' }, { status: 400 });
    taxes.push({ id, name, rate });
  }
  if (new Set(taxes.map((tax) => tax.id)).size !== taxes.length) return NextResponse.json({ error: 'Tax identifiers must be unique' }, { status: 400 });
  const project = await prisma.project.findUnique({ where: { id: access.projectId }, select: { details: true } });
  const details = project?.details && typeof project.details === 'object' && !Array.isArray(project.details) ? project.details as Record<string, unknown> : {};
  await prisma.project.update({ where: { id: access.projectId }, data: { details: { ...details, taxes } } });
  return NextResponse.json(taxes);
}
