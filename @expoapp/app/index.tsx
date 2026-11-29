import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useAuthSession } from '@neup/auth/AuthSessionProvider';
import { useAppTheme } from '@/components/theme/ThemeProvider';

// Restore the Neup session before choosing the authenticated app destination.
export default function IndexRoute() {
  const { authenticated, loading } = useAuthSession();
  const { colors } = useAppTheme();

  if (loading) {
    return <View style={[styles.loading, { backgroundColor: colors.background }]}><ActivityIndicator color={colors.accent} /></View>;
  }

  return <Redirect href={authenticated ? '/(tabs)/home' : '/auth'} />;
}

const styles = StyleSheet.create({ loading: { flex: 1, alignItems: 'center', justifyContent: 'center' } });
