import { FinanceEmptyState, FinancePage } from '@/components/finance/FinanceUI';

// Summarize the user's cash and bank accounts.
export default function AccountsScreen() {
  return (
    <FinancePage title="Accounts" subtitle="Your cash and bank accounts.">
      <FinanceEmptyState title="No accounts to show" message="Your finance accounts will appear here when they are connected." />
    </FinancePage>
  );
}
