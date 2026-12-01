import { prisma } from '@neup/core/database/prisma';

export const DEFAULT_CHART_OF_ACCOUNTS = [
  { code: '1100', name: 'Cash Account', category: 'Assets' },
  { code: '1200', name: 'Accounts Receivable', category: 'Assets' },
  { code: '1300', name: 'Inventory', category: 'Assets' },
  { code: '1500', name: 'Fixed Assets', category: 'Assets' },
  { code: '2100', name: 'Accounts Payable', category: 'Liabilities' },
  { code: '2200', name: 'Loans Payable', category: 'Liabilities' },
  { code: '2300', name: 'VAT Payable', category: 'Liabilities' },
  { code: '2400', name: 'Tax Payable', category: 'Liabilities' },
  { code: '2600', name: 'Customer Advances', category: 'Liabilities' },
  { code: '3100', name: 'Share Capital', category: 'Equity' },
  { code: '3300', name: 'Retained Earnings', category: 'Equity' },
  { code: '4100', name: 'Sales Revenue', category: 'Revenue' },
  { code: '4200', name: 'Service Revenue', category: 'Revenue' },
  { code: '5200', name: 'Salary Expenses', category: 'Expenses' },
  { code: '5300', name: 'Rent Expenses', category: 'Expenses' },
  { code: '5400', name: 'Marketing Expenses', category: 'Expenses' },
  { code: '5700', name: 'Bank Charges', category: 'Expenses' },
] as const;

// Create any missing standard accounts and return the project's complete chart.
export async function ensureChartOfAccounts(projectId: string) {
  await prisma.chartOfAccount.createMany({
    data: DEFAULT_CHART_OF_ACCOUNTS.map((account) => ({ ...account, projectId })),
    skipDuplicates: true,
  });

  return prisma.chartOfAccount.findMany({
    where: { projectId },
    orderBy: [{ code: 'asc' }],
  });
}
