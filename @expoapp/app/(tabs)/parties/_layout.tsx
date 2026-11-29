import { Stack } from 'expo-router';

// Keep party list, creation, and detail routes inside one tab stack.
export default function PartiesLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
