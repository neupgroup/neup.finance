import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '@/components/theme/ThemeProvider';

// Present a simple starting screen using the shared app palette and spacing.
export default function HomeScreen() {
  const { colors, isDark } = useAppTheme();

  return (
    <View style={[styles.page, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={[styles.mark, { backgroundColor: colors.subtle }]}>
        <Text style={[styles.markText, { color: colors.accent }]}>N</Text>
      </View>
      <Text style={[styles.title, { color: colors.text }]}>Neup Finance</Text>
      <Text style={[styles.description, { color: colors.muted }]}>Your money, with a clearer view.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  mark: { width: 64, height: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  markText: { fontFamily: 'Outfit_700Bold', fontSize: 34 },
  title: { fontFamily: 'Outfit_600SemiBold', fontSize: 28, lineHeight: 36 },
  description: { fontFamily: 'Outfit_400Regular', fontSize: 16, lineHeight: 24, marginTop: 8 },
});
