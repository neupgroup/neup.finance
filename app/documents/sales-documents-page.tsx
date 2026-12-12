'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowDownLeft, ArrowUpRight, BadgeDollarSign, ClipboardList, FileCheck2, FileMinus2, FilePlus2, FileText, HandCoins, Plus, Receipt, ReceiptText, ShoppingBag } from 'lucide-react';
import { Badge } from '@neup/components/ui/badge';
import { LinkButton } from '@neup/components/ui/link-button';
import { Skeleton } from '@neup/components/ui/skeleton';
import { useDocumentInvoices, useDocumentProformas, useDocumentQuotations, useDocumentSalesOrders, useTransactionsList } from '@/core/hooks/api';
import { CardGroup, CardGroupItem } from '@/components/ui/card-group';

const documentTypes = [
  ['quotation', 'Quotation'],
  ['sales-order', 'Sales Order'],
  ['proforma-invoice', 'Proforma Invoice'],
  ['customer-payment', 'Customer Payment'],
  ['sales-income', 'Sales Income'],
  ['service-income', 'Service Income'],
  ['invoice', 'Invoice'],
  ['credit-note', 'Credit Note'],
  ['purchase-order', 'Purchase Order'],
  ['purchase-bill', 'Purchase Bill'],
  ['supplier-payment', 'Supplier Payment'],
  ['debit-note', 'Debit Note'],
  ['purchase', 'Purchase'],
] as const;

type DocumentType = (typeof documentTypes)[number][0];

const salesDocumentTypes = new Set<DocumentType>(['quotation', 'sales-order', 'proforma-invoice', 'invoice']);
const transactionDocumentTypes = new Set<DocumentType>([
  'customer-payment', 'sales-income', 'service-income', 'credit-note', 'purchase-order', 'purchase-bill', 'supplier-payment', 'debit-note', 'purchase',
]);

type DocumentListItem = {
  id: string;
  customerName: string;
  reference: string;
  date: string;
  status: string;
  type: DocumentType;
  currency: string;
  amount: number;
  href: string;
};

// Resolve a transaction's document stage, using saved type metadata or legacy category fields.
function getTransactionDocumentType(transaction: Record<string, any>): DocumentType | null {
  const details = transaction.details && typeof transaction.details === 'object' && !Array.isArray(transaction.details)
    ? transaction.details as Record<string, unknown>
    : {};
  const savedType = details.documentType;
  if (typeof savedType === 'string' && documentTypes.some(([value]) => value === savedType)) {
    return savedType as DocumentType;
  }

  const category = String(transaction.category ?? '').toLowerCase();
  const transactionType = String(transaction.transaction_type ?? '').toLowerCase();
  if (category === 'receivable') return 'customer-payment';
  if (category === 'payable') return 'supplier-payment';
  if (category === 'purchase') return transactionType === 'income' ? 'debit-note' : 'purchase';
  if (category === 'sales') return transactionType === 'expense' ? 'credit-note' : null;
  return null;
}

// Format a document amount using its saved currency.
function formatDocumentAmount(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

// Choose a readable status badge color based on the document's current state.
function getStatusBadgeClass(status: string) {
  const normalizedStatus = status.toLowerCase().replaceAll('_', '-');
  if (['cancelled', 'canceled', 'rejected', 'void', 'failed', 'error'].includes(normalizedStatus)) {
    return 'border-red-200 bg-red-100 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200';
  }
  if (['draft', 'pending', 'review-required'].includes(normalizedStatus)) {
    return 'border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200';
  }
  if (['paid', 'completed', 'posted'].includes(normalizedStatus)) {
    return 'border-green-200 bg-green-100 text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-200';
  }
  if (['overdue', 'unpaid'].includes(normalizedStatus)) {
    return 'border-orange-200 bg-orange-100 text-orange-800 dark:border-orange-900 dark:bg-orange-950 dark:text-orange-200';
  }
  if (['active', 'confirmed', 'converted'].includes(normalizedStatus)) {
    return 'border-blue-200 bg-blue-100 text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200';
  }
  return 'border-sky-200 bg-sky-100 text-sky-800 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-200';
}

// Format a saved status for consistent display across document types.
function formatDocumentStatus(status: string) {
  return status.replaceAll('_', ' ').replaceAll('-', ' ');
}

// Select a familiar icon that reflects the document's accounting purpose.
function getDocumentTypeIcon(type: DocumentType) {
  switch (type) {
    case 'quotation': return FileText;
    case 'sales-order': return ClipboardList;
    case 'proforma-invoice': return FileCheck2;
    case 'invoice': return Receipt;
    case 'customer-payment': return ArrowDownLeft;
    case 'sales-income': return BadgeDollarSign;
    case 'service-income': return HandCoins;
    case 'supplier-payment': return HandCoins;
    case 'credit-note': return FileMinus2;
    case 'debit-note': return FilePlus2;
    case 'purchase-order': return ClipboardList;
    case 'purchase-bill': return ReceiptText;
    case 'purchase': return ShoppingBag;
    default: return BadgeDollarSign;
  }
}

// Build a stable URL that keeps the selected project in the document flow.
function withProject(href: string, projectId: string | null) {
  const url = new URL(href, 'https://documents.local');
  if (projectId) url.searchParams.set('book', projectId);
  return `${url.pathname}${url.search}${url.hash}`;
}

// Render document card placeholders while records load.
function DocumentListSkeletonContent() {
  return (
    <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Skeleton className="h-5 w-5 shrink-0" />
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-5 w-24 rounded-full" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <Skeleton className="h-3 w-48 max-w-full" />
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-4 w-4" />
          </div>
    </div>
  );
}

// Render the document creation link with the same content layout as document rows.
function AddDocumentCard({ href }: { href: string }) {
  return (
    <Link href={href} className="flex items-center justify-between gap-4">
      <span className="flex min-w-0 items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
          <FilePlus2 className="h-5 w-5 text-muted-foreground" />
        </span>
        <span className="min-w-0">
          <span className="truncate font-medium">Add document</span>
          <span className="block text-sm text-muted-foreground">Choose a sales, purchase, or accounting record to create.</span>
        </span>
      </span>
      <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

// Display sales and purchase lifecycle records together with their stage and current status.
export default function SalesDocumentsPage() {
  const searchParams = useSearchParams();
  const type = searchParams.get('type') ?? '';
  const selectedType = documentTypes.find(([value]) => value === type);
  const projectId = searchParams.get('book')?.trim() || null;
  const { data: transactions, isLoading: areTransactionsLoading } = useTransactionsList();
  const { quotations, isLoading: areQuotationsLoading } = useDocumentQuotations(!selectedType || type === 'quotation');
  const { salesOrders, isLoading: areSalesOrdersLoading } = useDocumentSalesOrders(!selectedType || type === 'sales-order');
  const { proformas, isLoading: areProformasLoading } = useDocumentProformas(!selectedType || type === 'proforma-invoice');
  const { invoices, isLoading: areInvoicesLoading } = useDocumentInvoices(!selectedType || type === 'invoice');

  const documentItems: DocumentListItem[] = [
    ...quotations.map((record) => ({
      id: record.id,
      customerName: record.customer.name,
      reference: record.referenceNumber,
      date: record.date,
      status: record.status,
      type: 'quotation' as const,
      currency: record.currency,
      amount: Number(record.total),
      href: `/documents/${encodeURIComponent(record.id)}?type=quotation`,
    })),
    ...salesOrders.map((record) => ({
      id: record.id,
      customerName: record.customer.name,
      reference: record.referenceNumber,
      date: record.date,
      status: record.status,
      type: 'sales-order' as const,
      currency: record.currency,
      amount: Number(record.total),
      href: `/documents/${encodeURIComponent(record.id)}?type=sales-order`,
    })),
    ...proformas.map((record) => ({
      id: record.id,
      customerName: record.customer.name,
      reference: record.referenceNumber,
      date: record.date,
      status: record.status,
      type: 'proforma-invoice' as const,
      currency: record.currency,
      amount: Number(record.total),
      href: `/documents/${encodeURIComponent(record.id)}?type=proforma-invoice`,
    })),
    ...invoices.map((record) => ({
      id: record.id,
      customerName: record.customer.name,
      reference: record.referenceNumber,
      date: record.date,
      status: record.status,
      type: 'invoice' as const,
      currency: record.currency,
      amount: Number(record.total),
      href: `/documents/${encodeURIComponent(record.id)}?type=invoice`,
    })),
    ...(transactions ?? [])
      .flatMap((record) => {
        const recordType = getTransactionDocumentType(record);
        if (!recordType) return [];
        const label = documentTypes.find(([value]) => value === recordType)?.[1] ?? 'Document';
        return [{
        id: record.id,
        customerName: record.party?.name ?? record.title,
        reference: record.reference_number ?? record.referenceNumber ?? label,
        date: record.date,
        status: record.status,
        type: recordType,
        currency: record.currency,
        amount: Number(record.total_amount),
        href: `/transactions/${encodeURIComponent(record.id)}`,
        }];
      }),
  ];

  const displayedItems = (selectedType
    ? documentItems.filter((item) => item.type === selectedType[0])
    : documentItems
  ).sort((first, second) => new Date(second.date).getTime() - new Date(first.date).getTime());

  const isLoading = (!selectedType || type === 'quotation') && areQuotationsLoading
    || (!selectedType || type === 'sales-order') && areSalesOrdersLoading
    || (!selectedType || type === 'proforma-invoice') && areProformasLoading
    || (!selectedType || type === 'invoice') && areInvoicesLoading
    || (!selectedType || transactionDocumentTypes.has(type as DocumentType)) && areTransactionsLoading;
  const newHref = selectedType
    ? salesDocumentTypes.has(selectedType[0])
      ? withProject(`/documents/new?type=${encodeURIComponent(selectedType[0])}`, projectId)
      : selectedType[0] === 'purchase'
        ? withProject('/documents/add', projectId)
        : selectedType[0] === 'sales-income' || selectedType[0] === 'service-income'
          ? withProject(`/documents/new?type=${encodeURIComponent(selectedType[0])}`, projectId)
        : withProject(`/transactions/new?record=${encodeURIComponent(selectedType[0])}`, projectId)
    : withProject('/documents/new?type=invoice', projectId);
  const newLabel = selectedType ? selectedType[0] === 'purchase' ? 'Add a document' : `New ${selectedType[1]}` : 'New Invoice';

  return (
    <main className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-bold tracking-tight">Documents</h1>
            </div>
            <p className="text-muted-foreground">Track sales and purchase documents, payments, and their current status in one place.</p>
          </div>
        </div>
      </div>

      <nav aria-label="Filter documents" className="flex flex-wrap gap-2">
        <Link href={withProject('/documents', projectId)} aria-current={!selectedType ? 'page' : undefined} className={`rounded-md border px-3 py-2 text-sm transition-colors hover:bg-muted ${!selectedType ? 'border-primary bg-primary/10 font-medium text-foreground' : 'text-muted-foreground'}`}>
          All stages
        </Link>
        {documentTypes.map(([value, label]) => (
          <Link key={value} href={withProject(`/documents?type=${value}`, projectId)} aria-current={type === value ? 'page' : undefined} className={`rounded-md border px-3 py-2 text-sm transition-colors hover:bg-muted ${type === value ? 'border-primary bg-primary/10 font-medium text-foreground' : 'text-muted-foreground'}`}>
            {label}
          </Link>
        ))}
      </nav>

      {isLoading ? (
        <CardGroup aria-label="Documents" aria-busy="true">
          <CardGroupItem><AddDocumentCard href={withProject('/documents/add', projectId)} /></CardGroupItem>
          {Array.from({ length: 4 }, (_, index) => (
            <CardGroupItem key={index}><DocumentListSkeletonContent /></CardGroupItem>
          ))}
        </CardGroup>
      ) : displayedItems.length ? (
        <CardGroup>
          <CardGroupItem><AddDocumentCard href={withProject('/documents/add', projectId)} /></CardGroupItem>
          {displayedItems.map((item) => {
            const label = documentTypes.find(([value]) => value === item.type)?.[1] ?? 'Document';
            const detailsHref = withProject(item.href, projectId);
            const DocumentTypeIcon = getDocumentTypeIcon(item.type);

            return (
              <CardGroupItem key={`${item.type}-${item.id}`}>
                <Link href={detailsHref} className="flex items-center justify-between gap-4">
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <DocumentTypeIcon className="h-5 w-5 text-muted-foreground" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-medium">{label} for {item.customerName}</span>
                      <Badge variant="outline" className={`capitalize ${getStatusBadgeClass(item.status)}`}>{formatDocumentStatus(item.status)}</Badge>
                    </span>
                    <span className="block text-sm text-muted-foreground">{item.reference} · {new Date(item.date).toLocaleDateString()}</span>
                  </span>
                </span>
                <span className="flex items-center gap-2 whitespace-nowrap font-medium">
                  {formatDocumentAmount(item.amount, item.currency)}
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                </span>
                </Link>
              </CardGroupItem>
            );
          })}
        </CardGroup>
      ) : (
        <CardGroup>
          <CardGroupItem><AddDocumentCard href={withProject('/documents/add', projectId)} /></CardGroupItem>
          <CardGroupItem className="text-center">
            <ReceiptText className="mx-auto h-8 w-8 text-muted-foreground" />
            <h2 className="mt-3 font-semibold">No {selectedType ? `${selectedType[1].toLowerCase()} records` : 'documents'} yet</h2>
            <p className="mt-1 text-sm text-muted-foreground">Create a {selectedType ? selectedType[1].toLowerCase() : 'document'} to see it here.</p>
            <LinkButton href={newHref} className="mt-4" preIcon={<Plus className="mr-2 h-4 w-4" />}>{newLabel}</LinkButton>
          </CardGroupItem>
        </CardGroup>
      )}
    </main>
  );
}
