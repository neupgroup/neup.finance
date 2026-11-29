import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { FinanceEmptyState, FinancePage } from '@/components/finance/FinanceUI';
import { fetchFinanceResource, useProjects } from '@/components/finance/ProjectData';
import { useAuthSession } from '@neup/auth/AuthSessionProvider';
import { useAppTheme } from '@/components/theme/ThemeProvider';

type DocumentKind = 'invoice' | 'quotation' | 'proforma-invoice';
type DocumentDetail = { id: string; subject: string; referenceNumber: string; status: string; currency: string; total: number | string; subtotal: number | string; date: string; dueDate?: string; expires?: string; customer: { name: string }; items: Array<{ id: string; name: string; description?: string | null; quantity: number | string; unit: string; rate: number | string; amount: number | string }> };
type DocumentResponse = { status: boolean; result?: DocumentDetail; error?: { description?: string } };
const DOCUMENT_PATH: Record<DocumentKind, string> = {
  invoice: '/bridge/api.v1/documents/invoices',
  quotation: '/bridge/api.v1/documents/quotations',
  'proforma-invoice': '/bridge/api.v1/documents/proformas',
};

// Load a document from its type-specific project API.
async function loadDocument(token: string, projectId: string, id: string, kind: DocumentKind) {
  const response = await fetchFinanceResource<DocumentResponse>(token, `${DOCUMENT_PATH[kind]}/${encodeURIComponent(id)}`, projectId);
  if (!response.status || !response.result) throw new Error(response.error?.description || 'Document could not be loaded.');
  return response.result;
}

// Show one invoice, quotation, or proforma invoice with its line items.
export default function DocumentDetailsScreen() {
  const { id, type } = useLocalSearchParams<{ id: string; type?: string }>();
  const { token } = useAuthSession();
  const { colors } = useAppTheme();
  const { selectedProject } = useProjects();
  const kind: DocumentKind = type === 'quotation' || type === 'proforma-invoice' ? type : 'invoice';
  const [document, setDocument] = useState<DocumentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!token || !selectedProject || !id) { setLoading(false); return; }
    setLoading(true); setError(null);
    try { setDocument(await loadDocument(token, selectedProject.id, id, kind)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load document.'); }
    finally { setLoading(false); }
  }, [token, selectedProject, id, kind]);
  useEffect(() => { void load(); }, [load]);

  return <FinancePage title={document?.referenceNumber || 'Document'} subtitle={selectedProject ? `Document in ${selectedProject.name}.` : 'Document details.'}>
    {loading ? <View style={styles.loading}><ActivityIndicator color={colors.accent} /></View>
      : error ? <FinanceEmptyState title="Document could not be loaded" message={error} />
        : !document ? <FinanceEmptyState title="Document not found" message="This document may have been removed or belongs to another project." />
          : <View style={styles.content}>
            <View style={[styles.summary, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.subject, { color: colors.text }]}>{document.subject}</Text>
              <Text style={[styles.meta, { color: colors.muted }]}>{document.customer?.name} · {kind.replace('-', ' ')} · {document.status}</Text>
              <Text style={[styles.total, { color: colors.text }]}>{document.currency} {Number(document.total).toLocaleString()}</Text>
              <Text style={[styles.meta, { color: colors.muted }]}>Date: {document.date.slice(0, 10)}{document.dueDate ? ` · Due: ${document.dueDate.slice(0, 10)}` : ''}{document.expires ? ` · Expires: ${document.expires.slice(0, 10)}` : ''}</Text>
            </View>
            <Text style={[styles.section, { color: colors.text }]}>Items</Text>
            <View style={styles.list}>{document.items.map((item) => <View key={item.id} style={[styles.item, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.copy}><Text style={[styles.itemName, { color: colors.text }]}>{item.name}</Text><Text style={[styles.meta, { color: colors.muted }]}>{Number(item.quantity)} {item.unit} × {document.currency} {Number(item.rate).toLocaleString()}</Text></View>
              <Text style={[styles.itemAmount, { color: colors.text }]}>{document.currency} {Number(item.amount).toLocaleString()}</Text>
            </View>)}</View>
          </View>}
  </FinancePage>;
}

const styles = StyleSheet.create({ loading: { minHeight: 180, alignItems: 'center', justifyContent: 'center' }, content: { gap: 12 }, summary: { borderWidth: 1, borderRadius: 18, padding: 18, gap: 8 }, subject: { fontFamily: 'Outfit_600SemiBold', fontSize: 18 }, meta: { fontFamily: 'Outfit_400Regular', fontSize: 12, textTransform: 'capitalize' }, total: { fontFamily: 'Outfit_700Bold', fontSize: 25, marginTop: 5 }, section: { fontFamily: 'Outfit_600SemiBold', fontSize: 17, marginTop: 5 }, list: { gap: 9 }, item: { minHeight: 68, borderWidth: 1, borderRadius: 15, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 10 }, copy: { flex: 1, gap: 5 }, itemName: { fontFamily: 'Outfit_600SemiBold', fontSize: 14 }, itemAmount: { fontFamily: 'Outfit_600SemiBold', fontSize: 13 } });
