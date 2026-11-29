import { Stack } from 'expo-router';

// Keep the document list, creation, and detail routes inside one tab stack.
export default function DocumentsLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
