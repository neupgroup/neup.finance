import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { FinanceEmptyState, FinancePage } from '@/components/finance/FinanceUI';
import { fetchFinanceResource, type FinanceParty, useProjects } from '@/components/finance/ProjectData';
import { useAuthSession } from '@neup/auth/AuthSessionProvider';
import { useAppTheme } from '@/components/theme/ThemeProvider';
import { Link } from 'expo-router';

// List the customers and suppliers connected to finance activity.
export default function PartiesScreen() {
  const { token } = useAuthSession();
  const { colors } = useAppTheme();
  const { selectedProject, selectedProjectId } = useProjects();
  const [parties, setParties] = useState<FinanceParty[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadParties = useCallback(async () => {
    if (!token || !selectedProjectId) { setParties([]); setLoading(false); return; }
    setLoading(true); setError(null);
    try { setParties(await fetchFinanceResource<FinanceParty[]>(token, '/bridge/api.v1/parties', selectedProjectId)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load parties.'); }
    finally { setLoading(false); }
  }, [token, selectedProjectId]);

  useEffect(() => { void loadParties(); }, [loadParties]);

  return (
    <FinancePage title="Parties" subtitle={selectedProject ? `People and businesses in ${selectedProject.name}.` : 'People and businesses you work with.'}>
      <Link href="/parties/new" style={[styles.addButton, { backgroundColor: colors.accent }]}>Add party</Link>
      {loading ? <View style={styles.state}><ActivityIndicator color={colors.accent} /><Text style={[styles.muted, { color: colors.muted }]}>Loading parties…</Text></View>
        : error ? <FinanceEmptyState title="Parties could not be loaded" message={error} />
          : parties.length === 0 ? <FinanceEmptyState title="No parties to show" message="This project has no customers or suppliers yet." />
            : <View style={styles.list}>{parties.map((party) => <Link key={party.id} href={`/parties/${party.id}`} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={[styles.mark, { backgroundColor: colors.subtle }]}><Text style={[styles.markText, { color: colors.accent }]}>{party.name.trim().charAt(0).toUpperCase() || 'P'}</Text></View>
              <View style={styles.copy}><Text style={[styles.name, { color: colors.text }]}>{party.name}</Text><Text style={[styles.meta, { color: colors.muted }]}>{party.type}</Text></View>
            </Link>)}</View>}
    </FinancePage>
  );
}

const styles = StyleSheet.create({ state: { minHeight: 180, alignItems: 'center', justifyContent: 'center', gap: 12 }, muted: { fontFamily: 'Outfit_400Regular', fontSize: 14 }, addButton: { alignSelf: 'flex-start', color: '#FFFFFF', overflow: 'hidden', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 11, fontFamily: 'Outfit_600SemiBold', fontSize: 14 }, list: { gap: 12 }, card: { minHeight: 76, borderWidth: 1, borderRadius: 18, padding: 15, flexDirection: 'row', alignItems: 'center', gap: 13 }, mark: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, markText: { fontFamily: 'Outfit_700Bold', fontSize: 19 }, copy: { flex: 1, gap: 4 }, name: { fontFamily: 'Outfit_600SemiBold', fontSize: 15 }, meta: { fontFamily: 'Outfit_400Regular', fontSize: 12, textTransform: 'capitalize' } });
