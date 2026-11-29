import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { FinanceEmptyState, FinancePage } from '@/components/finance/FinanceUI';
import { fetchFinanceResource, type FinanceAccount, useProjects } from '@/components/finance/ProjectData';
import { useAuthSession } from '@neup/auth/AuthSessionProvider';
import { useAppTheme } from '@/components/theme/ThemeProvider';

// List accounts belonging to the selected finance project.
export default function FinanceAccountsScreen() {
  const { token } = useAuthSession();
  const { colors } = useAppTheme();
  const { selectedProject, selectedProjectId } = useProjects();
  const [accounts, setAccounts] = useState<FinanceAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loadAccounts = useCallback(async () => {
    if (!token || !selectedProjectId) { setAccounts([]); setLoading(false); return; }
    setLoading(true); setError(null);
    try { setAccounts(await fetchFinanceResource<FinanceAccount[]>(token, '/bridge/api.v1/books', selectedProjectId)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load accounts.'); }
    finally { setLoading(false); }
  }, [token, selectedProjectId]);
  useEffect(() => { void loadAccounts(); }, [loadAccounts]);

  return <FinancePage title="Accounts" subtitle={selectedProject ? `Cash and bank accounts in ${selectedProject.name}.` : 'Your cash and bank accounts.'}>
    {loading ? <View style={styles.state}><ActivityIndicator color={colors.accent} /><Text style={[styles.muted, { color: colors.muted }]}>Loading accounts…</Text></View>
      : error ? <FinanceEmptyState title="Accounts could not be loaded" message={error} />
        : accounts.length === 0 ? <FinanceEmptyState title="No accounts to show" message="This project has no cash or bank accounts yet." />
          : <View style={styles.list}>{accounts.map((account) => <Link key={account.id} href={`/finaccounts/${account.id}`} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={[styles.mark, { backgroundColor: colors.subtle }]}><Text style={[styles.markText, { color: colors.accent }]}>{account.type === 'Bank' ? 'B' : 'C'}</Text></View>
            <View style={styles.copy}><Text style={[styles.name, { color: colors.text }]}>{account.name}</Text><Text style={[styles.meta, { color: colors.muted }]}>{[account.type, account.bankName].filter(Boolean).join(' · ')}</Text></View>
            <Text style={[styles.balance, { color: colors.text }]}>{account.currency || ''} {Number(account.balance).toLocaleString()}</Text>
          </Link>)}</View>}
  </FinancePage>;
}

const styles = StyleSheet.create({ state: { minHeight: 180, alignItems: 'center', justifyContent: 'center', gap: 12 }, muted: { fontFamily: 'Outfit_400Regular', fontSize: 14 }, list: { gap: 12 }, card: { minHeight: 78, borderWidth: 1, borderRadius: 18, padding: 15, flexDirection: 'row', alignItems: 'center', gap: 12 }, mark: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, markText: { fontFamily: 'Outfit_700Bold', fontSize: 18 }, copy: { flex: 1, gap: 4 }, name: { fontFamily: 'Outfit_600SemiBold', fontSize: 15 }, meta: { fontFamily: 'Outfit_400Regular', fontSize: 12 }, balance: { fontFamily: 'Outfit_600SemiBold', fontSize: 14 } });
