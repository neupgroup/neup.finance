import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { FinanceEmptyState, FinancePage } from '@/components/finance/FinanceUI';
import { fetchFinanceResource, type FinanceParty, useProjects } from '@/components/finance/ProjectData';
import { useAuthSession } from '@neup/auth/AuthSessionProvider';
import { useAppTheme } from '@/components/theme/ThemeProvider';

type DocumentKind = 'invoice' | 'quotation' | 'proforma-invoice';
const KIND_OPTIONS: Array<{ value: DocumentKind; label: string }> = [
  { value: 'invoice', label: 'Invoice' },
  { value: 'quotation', label: 'Quotation' },
  { value: 'proforma-invoice', label: 'Proforma' },
];
const DOCUMENT_PATH: Record<DocumentKind, string> = {
  invoice: '/bridge/api.v1/documents/invoices',
  quotation: '/bridge/api.v1/documents/quotations',
  'proforma-invoice': '/bridge/api.v1/documents/proformas',
};

function currentDate() { return new Date().toISOString().slice(0, 10); }
function futureDate(days: number) { const date = new Date(); date.setDate(date.getDate() + days); return date.toISOString().slice(0, 10); }

// Create a single line document for a customer in the selected project.
export default function AddDocumentScreen() {
  const { token } = useAuthSession();
  const { colors } = useAppTheme();
  const { selectedProject } = useProjects();
  const [parties, setParties] = useState<FinanceParty[]>([]);
  const [kind, setKind] = useState<DocumentKind>('invoice');
  const [customerId, setCustomerId] = useState('');
  const [subject, setSubject] = useState('');
  const [itemName, setItemName] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('NPR');
  const [date, setDate] = useState(currentDate());
  const [endDate, setEndDate] = useState(futureDate(30));
  const [loadingParties, setLoadingParties] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadParties = useCallback(async () => {
    if (!token || !selectedProject) { setParties([]); setLoadingParties(false); return; }
    setLoadingParties(true);
    try {
      const result = await fetchFinanceResource<FinanceParty[]>(token, '/bridge/api.v1/parties', selectedProject.id);
      const customers = result.filter((party) => party.type.toLowerCase() === 'customer');
      setParties(customers);
      setCustomerId((current) => customers.some((party) => party.id === current) ? current : customers[0]?.id ?? '');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load customers.'); }
    finally { setLoadingParties(false); }
  }, [token, selectedProject]);
  useEffect(() => { void loadParties(); }, [loadParties]);

  async function createDocument() {
    const numericAmount = Number(amount);
    if (!token || !selectedProject) { setError('Select a project before adding a document.'); return; }
    if (!customerId) { setError('Add or select a customer first.'); return; }
    if (!itemName.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) { setError('Enter an item and a positive amount.'); return; }
    setSaving(true); setError(null);
    const item = { name: itemName.trim(), description: null, quantity: 1, unit: 'unit', rate: numericAmount, discountType: 'percentage', discountValue: 0, discountAmount: 0, taxRate: 0, taxAmount: 0, amount: numericAmount, sortIndex: 0 };
    const payload = {
      customerId, subject: subject.trim(), currency: currency.trim().toUpperCase(), exchangeRate: 1,
      date, ...(kind === 'quotation' ? { expires: endDate } : { dueDate: endDate }),
      subtotal: numericAmount, discountType: 'line_items', discountValue: 0, discountAmount: 0,
      taxTotal: 0, hasAdjustments: false, total: numericAmount, status: 'draft', items: [item],
    };
    try {
      const response = await fetchFinanceResource<{ status: boolean; result?: { id: string }; error?: { description?: string } }>(token, DOCUMENT_PATH[kind], selectedProject.id, { method: 'POST', body: JSON.stringify(payload) });
      if (!response.status || !response.result?.id) throw new Error(response.error?.description || 'Document creation failed.');
      router.replace({ pathname: '/documents/[id]', params: { id: response.result.id, type: kind } });
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to create document.'); }
    finally { setSaving(false); }
  }

  return <FinancePage title="Add document" subtitle={selectedProject ? `Create a document for ${selectedProject.name}.` : 'Select a project first.'}>
    {loadingParties ? <View style={styles.loading}><ActivityIndicator color={colors.accent} /></View> : parties.length === 0 ? <FinanceEmptyState title="No customers found" message="Add a customer under Parties before creating a document." /> : <View style={styles.form}>
      <Text style={[styles.label, { color: colors.text }]}>Document type</Text>
      <View style={styles.row}>{KIND_OPTIONS.map((option) => <Pressable key={option.value} onPress={() => setKind(option.value)} style={[styles.choice, { borderColor: kind === option.value ? colors.accent : colors.border, backgroundColor: kind === option.value ? colors.subtle : colors.surface }]}><Text style={[styles.choiceText, { color: kind === option.value ? colors.accent : colors.text }]}>{option.label}</Text></Pressable>)}</View>
      <Text style={[styles.label, { color: colors.text }]}>Customer</Text>
      <View style={styles.row}>{parties.map((party) => <Pressable key={party.id} onPress={() => setCustomerId(party.id)} style={[styles.choice, { borderColor: customerId === party.id ? colors.accent : colors.border, backgroundColor: customerId === party.id ? colors.subtle : colors.surface }]}><Text style={[styles.choiceText, { color: customerId === party.id ? colors.accent : colors.text }]}>{party.name}</Text></Pressable>)}</View>
      <Text style={[styles.label, { color: colors.text }]}>Subject (optional)</Text><TextInput value={subject} onChangeText={setSubject} placeholder="Document subject" placeholderTextColor={colors.muted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]} />
      <Text style={[styles.label, { color: colors.text }]}>Item</Text><TextInput value={itemName} onChangeText={setItemName} placeholder="Description" placeholderTextColor={colors.muted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]} />
      <View style={styles.rowInputs}><View style={styles.flex}><Text style={[styles.label, { color: colors.text }]}>Amount</Text><TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={colors.muted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]} /></View><View style={styles.flex}><Text style={[styles.label, { color: colors.text }]}>Currency</Text><TextInput value={currency} onChangeText={setCurrency} autoCapitalize="characters" style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]} /></View></View>
      <View style={styles.rowInputs}><View style={styles.flex}><Text style={[styles.label, { color: colors.text }]}>Date (YYYY-MM-DD)</Text><TextInput value={date} onChangeText={setDate} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]} /></View><View style={styles.flex}><Text style={[styles.label, { color: colors.text }]}>{kind === 'quotation' ? 'Expires' : 'Due date'}</Text><TextInput value={endDate} onChangeText={setEndDate} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]} /></View></View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable disabled={saving} onPress={() => void createDocument()} style={[styles.submit, { backgroundColor: colors.accent, opacity: saving ? 0.7 : 1 }]}>{saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>Create document</Text>}</Pressable>
    </View>}
  </FinancePage>;
}

const styles = StyleSheet.create({ form: { gap: 9 }, loading: { minHeight: 160, alignItems: 'center', justifyContent: 'center' }, label: { fontFamily: 'Outfit_600SemiBold', fontSize: 13, marginTop: 6 }, row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, choice: { borderWidth: 1, borderRadius: 11, paddingHorizontal: 12, paddingVertical: 9 }, choiceText: { fontFamily: 'Outfit_500Medium', fontSize: 12 }, input: { minHeight: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontFamily: 'Outfit_400Regular', fontSize: 14 }, rowInputs: { flexDirection: 'row', gap: 10 }, flex: { flex: 1, gap: 4 }, error: { color: '#B42318', fontFamily: 'Outfit_400Regular', fontSize: 13 }, submit: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 13, marginTop: 9 }, submitText: { color: '#FFFFFF', fontFamily: 'Outfit_600SemiBold', fontSize: 14 } });
