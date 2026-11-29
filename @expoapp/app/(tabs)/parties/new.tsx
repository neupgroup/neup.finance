import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { FinancePage } from '@/components/finance/FinanceUI';
import { fetchFinanceResource, useProjects } from '@/components/finance/ProjectData';
import { useAuthSession } from '@neup/auth/AuthSessionProvider';
import { useAppTheme } from '@/components/theme/ThemeProvider';

// Create a new customer or supplier for the selected project.
export default function NewPartyScreen() {
  const { token } = useAuthSession();
  const { colors } = useAppTheme();
  const { selectedProject } = useProjects();
  const [name, setName] = useState('');
  const [type, setType] = useState('Customer');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createParty() {
    if (!token || !selectedProject) { setError('Select a project before adding a party.'); return; }
    if (!name.trim()) { setError('Enter a party name.'); return; }
    setSaving(true); setError(null);
    try {
      await fetchFinanceResource(token, '/bridge/api.v1/parties', selectedProject.id, {
        method: 'POST', body: JSON.stringify({ name: name.trim(), type }),
      });
      router.replace('/parties');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to create party.'); }
    finally { setSaving(false); }
  }

  return <FinancePage title="New party" subtitle={selectedProject ? `Add a customer or supplier to ${selectedProject.name}.` : 'Select a project first.'}>
    <View style={styles.form}>
      <Text style={[styles.label, { color: colors.text }]}>Name</Text>
      <TextInput value={name} onChangeText={setName} placeholder="Business or person name" placeholderTextColor={colors.muted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]} />
      <Text style={[styles.label, { color: colors.text }]}>Type</Text>
      <View style={styles.typeRow}>{['Customer', 'Supplier', 'Other'].map((option) => <Pressable key={option} onPress={() => setType(option)} style={[styles.typeOption, { borderColor: type === option ? colors.accent : colors.border, backgroundColor: type === option ? colors.subtle : colors.surface }]}><Text style={[styles.typeText, { color: type === option ? colors.accent : colors.text }]}>{option}</Text></Pressable>)}</View>
      {error ? <Text style={[styles.error, { color: '#B42318' }]}>{error}</Text> : null}
      <Pressable disabled={saving} onPress={() => void createParty()} style={[styles.submit, { backgroundColor: colors.accent, opacity: saving ? 0.7 : 1 }]}>{saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>Save party</Text>}</Pressable>
    </View>
  </FinancePage>;
}

const styles = StyleSheet.create({ form: { gap: 11 }, label: { fontFamily: 'Outfit_600SemiBold', fontSize: 14, marginTop: 8 }, input: { minHeight: 50, borderWidth: 1, borderRadius: 13, paddingHorizontal: 14, fontFamily: 'Outfit_400Regular', fontSize: 15 }, typeRow: { flexDirection: 'row', gap: 8 }, typeOption: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 }, typeText: { fontFamily: 'Outfit_500Medium', fontSize: 13 }, error: { fontFamily: 'Outfit_400Regular', fontSize: 13 }, submit: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 13, marginTop: 8 }, submitText: { color: '#FFFFFF', fontFamily: 'Outfit_600SemiBold', fontSize: 14 } });
