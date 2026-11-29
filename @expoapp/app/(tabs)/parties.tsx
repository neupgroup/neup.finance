import { FinanceEmptyState, FinancePage } from '@/components/finance/FinanceUI';

// List the customers and suppliers connected to finance activity.
export default function PartiesScreen() {
  return (
    <FinancePage title="Parties" subtitle="People and businesses you work with.">
      <FinanceEmptyState title="No parties to show" message="Your customers and suppliers will appear here when finance data is connected." />
    </FinancePage>
  );
}
