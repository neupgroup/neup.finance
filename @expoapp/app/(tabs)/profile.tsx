import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useUserInfo } from '@neup/auth/auth';
import { getInitials } from '@neup/auth/user-info';
import { useAuthSession } from '@neup/auth/AuthSessionProvider';
import { FinancePage } from '@/components/finance/FinanceUI';
import { useAppTheme } from '@/components/theme/ThemeProvider';

// Show only identity fields returned by the validated Neup auth session.
export default function ProfileScreen() {
  const router = useRouter();
  const session = useAuthSession();
  const user = useUserInfo();
  const { colors } = useAppTheme();
  const [signingOut, setSigningOut] = useState(false);
  const displayName = user.account.displayName ?? user.account.neupid ?? 'Neup account';
  const initials = getInitials(user) ?? 'N';

  // Clear the validated session, then return through Neup's auth route.
  async function signOut() {
    setSigningOut(true);
    try {
      await session.setToken(null);
      router.replace('/auth');
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <FinancePage title="Profile" subtitle="Your Neup account.">
      {session.loading ? (
        <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : user.isAuthenticated ? (
        <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {user.account.displayImage ? (
            <Image source={{ uri: user.account.displayImage }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.initials, { backgroundColor: colors.subtle }]}>
              <Text style={[styles.initialsText, { color: colors.accent }]}>{initials}</Text>
            </View>
          )}
          <Text style={[styles.name, { color: colors.text }]}>{displayName}</Text>
          {user.account.neupid ? <Text style={[styles.neupId, { color: colors.muted }]}>NeupID · {user.account.neupid}</Text> : null}
          <View style={[styles.status, { backgroundColor: colors.subtle }]}>
            <Text style={[styles.statusText, { color: colors.accent }]}>Connected to Neup</Text>
          </View>
          {session.error ? <Text style={[styles.error, { color: colors.muted }]}>{session.error}</Text> : null}
          <Pressable accessibilityRole="button" disabled={signingOut} onPress={() => void signOut()} style={[styles.button, { borderColor: colors.border }]}>
            {signingOut ? <ActivityIndicator color={colors.accent} /> : <Text style={[styles.buttonText, { color: colors.text }]}>Sign out</Text>}
          </Pressable>
        </View>
      ) : (
        <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.name, { color: colors.text }]}>Sign in to Neup</Text>
          <Text style={[styles.neupId, { color: colors.muted }]}>Connect your account to continue to Neup Finance.</Text>
          {session.error ? <Text style={[styles.error, { color: colors.muted }]}>{session.error}</Text> : null}
          <Pressable accessibilityRole="button" onPress={() => router.push('/auth')} style={[styles.button, { backgroundColor: colors.accent, borderColor: colors.accent }]}>
            <Text style={[styles.buttonText, { color: '#FFFFFF' }]}>Continue with Neup</Text>
          </Pressable>
          {session.error ? <Pressable accessibilityRole="button" onPress={() => void session.retry()}><Text style={[styles.retry, { color: colors.accent }]}>Retry session</Text></Pressable> : null}
        </View>
      )}
    </FinancePage>
  );
}

const styles = StyleSheet.create({
  panel: { alignItems: 'center', borderWidth: 1, borderRadius: 20, padding: 24, minHeight: 230 },
  avatar: { width: 76, height: 76, borderRadius: 26, marginBottom: 16 },
  initials: { alignItems: 'center', justifyContent: 'center' },
  initialsText: { fontFamily: 'Outfit_600SemiBold', fontSize: 25 },
  name: { fontFamily: 'Outfit_600SemiBold', fontSize: 20, textAlign: 'center' },
  neupId: { fontFamily: 'Outfit_400Regular', fontSize: 13, textAlign: 'center', marginTop: 6 },
  status: { borderRadius: 99, paddingHorizontal: 12, paddingVertical: 6, marginTop: 14 },
  statusText: { fontFamily: 'Outfit_500Medium', fontSize: 12 },
  error: { fontFamily: 'Outfit_400Regular', fontSize: 12, textAlign: 'center', marginTop: 12 },
  button: { minHeight: 46, width: '100%', borderWidth: 1, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 24 },
  buttonText: { fontFamily: 'Outfit_600SemiBold', fontSize: 14 },
  retry: { fontFamily: 'Outfit_500Medium', fontSize: 13, paddingTop: 15 },
});
