import { Redirect } from 'expo-router';

// Send the Accounts tab to the full finance account route.
export default function AccountsTabRedirect() {
  return <Redirect href="/finaccounts" />;
}
