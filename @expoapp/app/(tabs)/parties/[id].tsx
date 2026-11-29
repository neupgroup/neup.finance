import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { FinanceEmptyState, FinancePage } from '@/components/finance/FinanceUI';
import { fetchFinanceResource, type FinanceParty, useProjects } from '@/components/finance/ProjectData';
import { useAuthSession } from '@neup/auth/AuthSessionProvider';
import { useAppTheme } from '@/components/theme/ThemeProvider';

type PartyDetails = FinanceParty & { contacts: Array<{ id: string; type: string; value: string }>; paymentMethods: Array<{ id: string; type: string; value: string }> };

// Show the selected project's party profile and contact details.
export default function PartyDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuthSession();
  const { colors } = useAppTheme();
  const { selectedProject } = useProjects();
  const [party, setParty] = useState<PartyDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loadParty = useCallback(async () => {
    if (!token || !selectedProject || !id) { setLoading(false); return; }
    setLoading(true); setError(null);
    try { setParty(await fetchFinanceResource<PartyDetails>(token, `/bridge/api.v1/parties/${encodeURIComponent(id)}`, selectedProject.id)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load party.'); }
    finally { setLoading(false); }
  }, [token, selectedProject, id]);
  useEffect(() => { void loadParty(); }, [loadParty]);

  return <FinancePage title={party?.name ?? 'Party'} subtitle={selectedProject ? `Details in ${selectedProject.name}.` : 'Party details.'}>
    {loading ? <View style={styles.state}><ActivityIndicator color={colors.accent} /></View>
      : error ? <FinanceEmptyState title="Party could not be loaded" message={error} />
        : !party ? <FinanceEmptyState title="Party not found" message="This party may have been removed or belongs to another project." />
          : <View style={styles.content}>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}><Text style={[styles.label, { color: colors.muted }]}>Type</Text><Text style={[styles.value, { color: colors.text }]}>{party.type}</Text></View>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}><Text style={[styles.label, { color: colors.muted }]}>Contacts</Text>{party.contacts.length ? party.contacts.map((contact) => <Text key={contact.id} style={[styles.value, { color: colors.text }]}>{contact.type}: {contact.value}</Text>) : <Text style={[styles.muted, { color: colors.muted }]}>No contacts added.</Text>}</View>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}><Text style={[styles.label, { color: colors.muted }]}>Payment methods</Text>{party.paymentMethods.length ? party.paymentMethods.map((item) => <Text key={item.id} style={[styles.value, { color: colors.text }]}>{item.type}: {item.value}</Text>) : <Text style={[styles.muted, { color: colors.muted }]}>No payment methods added.</Text>}</View>
          </View>}
  </FinancePage>;
}

const styles = StyleSheet.create({ state: { minHeight: 180, alignItems: 'center', justifyContent: 'center' }, content: { gap: 12 }, card: { borderWidth: 1, borderRadius: 17, padding: 17, gap: 8 }, label: { fontFamily: 'Outfit_500Medium', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.7 }, value: { fontFamily: 'Outfit_500Medium', fontSize: 15 }, muted: { fontFamily: 'Outfit_400Regular', fontSize: 13 } });
