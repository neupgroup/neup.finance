import type { NextRequest } from 'next/server';
import { prisma } from '@neup/core/database/prisma';
import { ensureAccountRecord } from '@/server/account';

export type ProjectAccess = {
  accountId: string;
  projectId: string;
  permissions: string[];
};

export async function getProjectAccess(req: NextRequest): Promise<ProjectAccess | null> {
  return getProjectAccessForToken(
    req.cookies.get('auth')?.value ?? req.headers.get('x-auth-account') ?? undefined,
    req.nextUrl.searchParams.get('project')?.trim(),
  );
}

export async function getProjectAccessForToken(authToken?: string, projectId?: string): Promise<ProjectAccess | null> {
  if (!authToken) return null;
  const account = await ensureAccountRecord(authToken);
  if (!account) return null;

  const grants = projectId
    ? await prisma.access.findMany({
        where: {
          accountId: account.id,
          projectId,
          status: 'active',
          project: { status: 'active' },
        },
        include: { role: true },
      })
    : await prisma.access.findMany({
        where: {
          accountId: account.id,
          status: 'active',
          project: { status: 'active' },
        },
        include: { role: true },
        orderBy: { permittedOn: 'asc' },
        take: 1,
      });
  if (grants.length === 0) return null;

  const resolvedProjectId = projectId || grants[0].projectId;

  return {
    accountId: account.id,
    projectId: resolvedProjectId,
    permissions: [...new Set(grants.flatMap((grant) =>
      Array.isArray(grant.role.permissions)
        ? grant.role.permissions.filter((permission): permission is string => typeof permission === 'string')
        : []
    ))],
  };
}

export function canAccess(access: ProjectAccess, permission: string): boolean {
  return access.permissions.includes('*') || access.permissions.includes(permission);
}
