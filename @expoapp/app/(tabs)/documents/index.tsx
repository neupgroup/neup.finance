import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { FinanceEmptyState, FinancePage } from '@/components/finance/FinanceUI';
import { fetchFinanceResource, useProjects } from '@/components/finance/ProjectData';
import { useAuthSession } from '@neup/auth/AuthSessionProvider';
import { useAppTheme } from '@/components/theme/ThemeProvider';

type DocumentRecord = { id: string; subject: string; referenceNumber: string; status: string; currency: string; total: number | string; date: string; customer?: { name: string } | null };
type DocumentKind = 'invoice' | 'quotation' | 'proforma-invoice';
type DocumentListResponse = { status: boolean; result?: DocumentRecord[]; error?: { description?: string } };
const DOCUMENTS: Array<{ type: DocumentKind; path: string; label: string }> = [
  { type: 'invoice', path: '/bridge/api.v1/documents/invoices', label: 'Invoices' },
  { type: 'quotation', path: '/bridge/api.v1/documents/quotations', label: 'Quotations' },
  { type: 'proforma-invoice', path: '/bridge/api.v1/documents/proformas', label: 'Proforma invoices' },
];

// Load the supported document types and combine them by creation date.
async function loadProjectDocuments(token: string, projectId: string) {
  const groups = await Promise.all(DOCUMENTS.map(async (kind) => {
    const response = await fetchFinanceResource<DocumentListResponse>(token, kind.path, projectId);
    if (!response.status) throw new Error(response.error?.description || `Unable to load ${kind.label.toLowerCase()}.`);
    return (response.result ?? []).map((document) => ({ ...document, type: kind.type }));
  }));
  return groups.flat().sort((first, second) => new Date(second.date).getTime() - new Date(first.date).getTime());
}

// List invoices, quotations, and proforma invoices for the selected project.
export default function DocumentsScreen() {
  const { token } = useAuthSession();
  const { colors } = useAppTheme();
  const { selectedProject } = useProjects();
  const [documents, setDocuments] = useState<Array<DocumentRecord & { type: DocumentKind }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loadDocuments = useCallback(async () => {
    if (!token || !selectedProject) { setDocuments([]); setLoading(false); return; }
    setLoading(true); setError(null);
    try { setDocuments(await loadProjectDocuments(token, selectedProject.id)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load documents.'); }
    finally { setLoading(false); }
  }, [token, selectedProject]);
  useEffect(() => { void loadDocuments(); }, [loadDocuments]);

  return <FinancePage title="Documents" subtitle={selectedProject ? `Invoices and quotes for ${selectedProject.name}.` : 'Project invoices and quotes.'}>
    <Link href="/documents/add" style={[styles.addButton, { backgroundColor: colors.accent }]}>Add document</Link>
    {loading ? <View style={styles.state}><ActivityIndicator color={colors.accent} /><Text style={[styles.muted, { color: colors.muted }]}>Loading documents…</Text></View>
      : error ? <FinanceEmptyState title="Documents could not be loaded" message={error} />
        : documents.length === 0 ? <FinanceEmptyState title="No documents yet" message="Invoices, quotations, and proforma invoices for this project will appear here." />
          : <View style={styles.list}>{documents.map((document) => <Link key={`${document.type}:${document.id}`} href={{ pathname: '/documents/[id]', params: { id: document.id, type: document.type } }} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.copy}><Text style={[styles.title, { color: colors.text }]}>{document.subject || document.referenceNumber}</Text><Text style={[styles.meta, { color: colors.muted }]}>{[document.referenceNumber, document.customer?.name, document.type, document.status].filter(Boolean).join(' · ')}</Text></View>
            <Text style={[styles.amount, { color: colors.text }]}>{document.currency} {Number(document.total).toLocaleString()}</Text>
          </Link>)}</View>}
  </FinancePage>;
}

const styles = StyleSheet.create({ addButton: { alignSelf: 'flex-start', color: '#FFFFFF', overflow: 'hidden', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 11, fontFamily: 'Outfit_600SemiBold', fontSize: 14 }, state: { minHeight: 180, alignItems: 'center', justifyContent: 'center', gap: 12 }, muted: { fontFamily: 'Outfit_400Regular', fontSize: 14 }, list: { gap: 11 }, card: { minHeight: 78, borderWidth: 1, borderRadius: 17, padding: 15, flexDirection: 'row', alignItems: 'center', gap: 12 }, copy: { flex: 1, gap: 5 }, title: { fontFamily: 'Outfit_600SemiBold', fontSize: 14 }, meta: { fontFamily: 'Outfit_400Regular', fontSize: 11, textTransform: 'capitalize' }, amount: { fontFamily: 'Outfit_600SemiBold', fontSize: 13 } });
