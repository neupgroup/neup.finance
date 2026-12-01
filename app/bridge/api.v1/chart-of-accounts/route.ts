import { NextRequest, NextResponse } from 'next/server';
import { canAccess, getProjectAccess } from '@/server/access';
import { ensureChartOfAccounts } from '@/services/chart-of-accounts';

// Return the project's chart, creating standard accounts the first time it is used.
export async function GET(request: NextRequest) {
  const access = await getProjectAccess(request);
  if (!access || !canAccess(access, 'transactions.read')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const accounts = await ensureChartOfAccounts(access.projectId);
  return NextResponse.json(accounts.map((account) => ({
    id: account.id,
    code: account.code,
    name: account.name,
    category: account.category,
    label: `${account.code} · ${account.name}`,
  })));
}
