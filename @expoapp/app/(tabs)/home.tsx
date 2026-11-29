import { FinanceEmptyState, FinancePage } from '@/components/finance/FinanceUI';
import { useUserInfo } from '@neup/auth/auth';
import { getFirstName } from '@neup/auth/user-info';

// Show a personalized but data-free dashboard until real finance data is connected.
export default function HomeScreen() {
  const user = useUserInfo();
  const firstName = getFirstName(user);

  return (
    <FinancePage title={firstName ? `Hello, ${firstName}` : 'Home'} subtitle="Your finance overview.">
      <FinanceEmptyState title="Your overview will appear here" message="Finance balances and activity will show once your finance data is connected." />
    </FinancePage>
  );
}
