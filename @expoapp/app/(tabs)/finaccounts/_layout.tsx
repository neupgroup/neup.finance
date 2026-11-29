import { Stack } from 'expo-router';

// Keep the account list and detail routes inside one tab stack.
export default function FinanceAccountsLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
