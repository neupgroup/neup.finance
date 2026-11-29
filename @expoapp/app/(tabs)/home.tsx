import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { FinanceEmptyState, FinancePage } from '@/components/finance/FinanceUI';
import { useUserInfo } from '@neup/auth/auth';
import { getFirstName } from '@neup/auth/user-info';
import { fetchFinanceResource, type FinanceAccount, useProjects } from '@/components/finance/ProjectData';
import { useAuthSession } from '@neup/auth/AuthSessionProvider';
import { useAppTheme } from '@/components/theme/ThemeProvider';

// Show a personalized but data-free dashboard until real finance data is connected.
export default function HomeScreen() {
  const user = useUserInfo();
  const firstName = getFirstName(user);
  const { token } = useAuthSession();
  const { colors } = useAppTheme();
  const { selectedProject, selectedProjectId } = useProjects();
  const [accounts, setAccounts] = useState<FinanceAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    if (!token || !selectedProjectId) { setAccounts([]); setLoading(false); return; }
    setLoading(true); setError(null);
    try { setAccounts(await fetchFinanceResource<FinanceAccount[]>(token, '/bridge/api.v1/books', selectedProjectId)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load project data.'); }
    finally { setLoading(false); }
  }, [token, selectedProjectId]);

  useEffect(() => { void loadOverview(); }, [loadOverview]);

  return (
    <FinancePage title={firstName ? `Hello, ${firstName}` : 'Home'} subtitle={selectedProject ? `Finance overview for ${selectedProject.name}.` : 'Your finance overview.'}>
      {loading ? <View style={styles.state}><ActivityIndicator color={colors.accent} /><Text style={[styles.muted, { color: colors.muted }]}>Loading project data…</Text></View>
        : error ? <FinanceEmptyState title="Project data could not be loaded" message={error} />
          : !selectedProject ? <FinanceEmptyState title="Select a project" message="Choose a project to see its finance data." />
            : accounts.length === 0 ? <FinanceEmptyState title="No accounts to show" message="This project has no cash or bank accounts yet." />
              : <View style={styles.list}><Text style={[styles.sectionTitle, { color: colors.text }]}>Accounts</Text>{accounts.map((account) => <View key={account.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.copy}><Text style={[styles.name, { color: colors.text }]}>{account.name}</Text><Text style={[styles.meta, { color: colors.muted }]}>{[account.type, account.bankName].filter(Boolean).join(' · ')}</Text></View>
                <Text style={[styles.balance, { color: colors.text }]}>{account.currency || ''} {Number(account.balance).toLocaleString()}</Text>
              </View>)}</View>}
    </FinancePage>
  );
}

const styles = StyleSheet.create({ state: { minHeight: 180, alignItems: 'center', justifyContent: 'center', gap: 12 }, muted: { fontFamily: 'Outfit_400Regular', fontSize: 14 }, list: { gap: 12 }, sectionTitle: { fontFamily: 'Outfit_600SemiBold', fontSize: 17 }, card: { minHeight: 76, borderWidth: 1, borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }, copy: { flex: 1, gap: 4 }, name: { fontFamily: 'Outfit_600SemiBold', fontSize: 15 }, meta: { fontFamily: 'Outfit_400Regular', fontSize: 12, textTransform: 'capitalize' }, balance: { fontFamily: 'Outfit_600SemiBold', fontSize: 14 } });
