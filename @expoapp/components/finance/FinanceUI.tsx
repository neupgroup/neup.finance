import { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '@/components/theme/ThemeProvider';

type EmptyStateProps = { title: string; message: string };
type PageProps = PropsWithChildren<{ title: string; subtitle: string }>;

// Render a consistent screen frame with the NeupEstate spacing and typography.
export function FinancePage({ title, subtitle, children }: PageProps) {
  const { colors } = useAppTheme();
  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      <View style={styles.headerRow}>
        <View style={styles.headerCopy}>
          <Text style={[styles.eyebrow, { color: colors.accent }]}>NEUP FINANCE</Text>
          <Text style={[styles.pageTitle, { color: colors.text }]}>{title}</Text>
          <Text style={[styles.pageSubtitle, { color: colors.muted }]}>{subtitle}</Text>
        </View>
      </View>
      {children}
    </ScrollView>
  );
}

// Explain why a finance section is empty without inventing account data.
export function FinanceEmptyState({ title, message }: EmptyStateProps) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={[styles.emptyMark, { backgroundColor: colors.subtle }]}>
        <Text style={[styles.emptyMarkText, { color: colors.accent }]}>N</Text>
      </View>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.emptyMessage, { color: colors.muted }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingTop: 26, paddingBottom: 40, gap: 22 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 84 },
  headerCopy: { flex: 1 },
  eyebrow: { fontFamily: 'Outfit_600SemiBold', fontSize: 11, letterSpacing: 1.3, marginBottom: 5 },
  pageTitle: { fontFamily: 'Outfit_600SemiBold', fontSize: 29, lineHeight: 35 },
  pageSubtitle: { fontFamily: 'Outfit_400Regular', fontSize: 14, lineHeight: 20, marginTop: 3 },
  emptyCard: { minHeight: 220, borderWidth: 1, borderRadius: 20, padding: 24, alignItems: 'center', justifyContent: 'center' },
  emptyMark: { width: 50, height: 50, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginBottom: 15 },
  emptyMarkText: { fontFamily: 'Outfit_700Bold', fontSize: 25 },
  emptyTitle: { fontFamily: 'Outfit_600SemiBold', fontSize: 17, textAlign: 'center' },
  emptyMessage: { fontFamily: 'Outfit_400Regular', fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 6, maxWidth: 270 },
});
