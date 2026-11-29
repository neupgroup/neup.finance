import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { FinanceEmptyState, FinancePage } from '@/components/finance/FinanceUI';
import { fetchFinanceResource, type FinanceAccount, useProjects } from '@/components/finance/ProjectData';
import { useAuthSession } from '@neup/auth/AuthSessionProvider';
import { useAppTheme } from '@/components/theme/ThemeProvider';

type AccountTransaction = { id: string; title: string; description?: string | null; currency: string; amount: number; direction: 'in' | 'out'; status: string; activityOn: string; party?: { name: string } | null };

// Show a finance account profile and its transaction history.
export default function FinanceAccountDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuthSession();
  const { colors } = useAppTheme();
  const { selectedProject } = useProjects();
  const [account, setAccount] = useState<FinanceAccount | null>(null);
  const [transactions, setTransactions] = useState<AccountTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loadAccount = useCallback(async () => {
    if (!token || !selectedProject || !id) { setLoading(false); return; }
    setLoading(true); setError(null);
    try {
      const [accountResult, transactionResult] = await Promise.all([
        fetchFinanceResource<FinanceAccount>(token, `/bridge/api.v1/books/${encodeURIComponent(id)}`, selectedProject.id),
        fetchFinanceResource<AccountTransaction[]>(token, `/bridge/api.v1/books/${encodeURIComponent(id)}/transactions`, selectedProject.id),
      ]);
      setAccount(accountResult); setTransactions(transactionResult);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load account.'); }
    finally { setLoading(false); }
  }, [token, selectedProject, id]);
  useEffect(() => { void loadAccount(); }, [loadAccount]);

  return <FinancePage title={account?.name ?? 'Account'} subtitle={selectedProject ? `Account details in ${selectedProject.name}.` : 'Finance account details.'}>
    {loading ? <View style={styles.state}><ActivityIndicator color={colors.accent} /></View>
      : error ? <FinanceEmptyState title="Account could not be loaded" message={error} />
        : !account ? <FinanceEmptyState title="Account not found" message="This account may have been removed or belongs to another project." />
          : <View style={styles.content}>
            <View style={[styles.summary, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.type, { color: colors.muted }]}>{[account.type, account.bankName, account.branch].filter(Boolean).join(' · ')}</Text>
              <Text style={[styles.balance, { color: colors.text }]}>{account.currency || ''} {Number(account.balance).toLocaleString()}</Text>
              <Text style={[styles.type, { color: colors.muted }]}>Current balance</Text>
            </View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Transactions</Text>
            {transactions.length === 0 ? <FinanceEmptyState title="No transactions yet" message="Account activity will appear here." /> : <View style={styles.list}>{transactions.map((transaction) => <View key={transaction.id} style={[styles.transaction, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.copy}><Text style={[styles.name, { color: colors.text }]}>{transaction.title}</Text><Text style={[styles.meta, { color: colors.muted }]}>{[transaction.party?.name, new Date(transaction.activityOn).toLocaleDateString()].filter(Boolean).join(' · ')}</Text></View>
              <Text style={[styles.amount, { color: transaction.direction === 'in' ? colors.accent : colors.text }]}>{transaction.direction === 'in' ? '+' : '−'}{transaction.currency} {Number(transaction.amount).toLocaleString()}</Text>
            </View>)}</View>}
          </View>}
  </FinancePage>;
}

const styles = StyleSheet.create({ state: { minHeight: 180, alignItems: 'center', justifyContent: 'center' }, content: { gap: 14 }, summary: { borderWidth: 1, borderRadius: 19, padding: 20, gap: 7 }, type: { fontFamily: 'Outfit_400Regular', fontSize: 13 }, balance: { fontFamily: 'Outfit_700Bold', fontSize: 28 }, sectionTitle: { fontFamily: 'Outfit_600SemiBold', fontSize: 18, marginTop: 4 }, list: { gap: 10 }, transaction: { minHeight: 72, borderWidth: 1, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }, copy: { flex: 1, gap: 5 }, name: { fontFamily: 'Outfit_600SemiBold', fontSize: 14 }, meta: { fontFamily: 'Outfit_400Regular', fontSize: 11 }, amount: { fontFamily: 'Outfit_600SemiBold', fontSize: 13 } });
