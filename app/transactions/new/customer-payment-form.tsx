'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Loader, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@neup/components/ui/button';
import { LinkButton } from '@neup/components/ui/link-button';
import { Input } from '@neup/components/ui/input';
import { Label } from '@neup/components/ui/label';
import { Textarea } from '@neup/components/ui/textarea';
import { Combobox } from '@/components/ui/combobox';
import { DateChoiceInput } from '@/components/ui/date-choice-input';
import { useToast } from '@neup/core/hooks/useToast';
import { useUser } from '@/core/providers/auth';
import { createTransaction, updateDocumentLifecycle, useDocumentProforma, useParties, useProjectBooks, useProjectChartOfAccounts, useProjectTaxes, useSelectedProject } from '@/core/hooks/api';

type PaymentMode = 'full' | 'partial';
type IncomeKind = 'goods' | 'service';
type PaymentLine = { id: string; name: string; quantity: string; unit: string; rate: string; discount: string; tax: string };

// Get today's date in local time for the payment date field.
function getLocalDateInputValue() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// Create a blank item row for a manually recorded sale or service.
function createPaymentLine(): PaymentLine {
  return { id: crypto.randomUUID(), name: '', quantity: '1', unit: 'pcs', rate: '', discount: '0', tax: '13' };
}

// Calculate a sales line subtotal, discount, tax, and total.
function calculatePaymentLine(line: PaymentLine) {
  const subtotal = Math.max(Number(line.quantity) || 0, 0) * Math.max(Number(line.rate) || 0, 0);
  const discount = subtotal * Math.min(Math.max(Number(line.discount) || 0, 0), 100) / 100;
  const taxable = subtotal - discount;
  const tax = taxable * Math.max(Number(line.tax) || 0, 0) / 100;
  return { subtotal, discount, taxable, tax, total: taxable + tax };
}

// Format the payment form totals in the document currency.
function formatMoney(value: number, currency: string) {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 2 }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

// Record customer income and its related VAT or tax payable amount.
export default function CustomerPaymentForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const projectId = searchParams.get('project')?.trim();
  const proformaId = searchParams.get('sourceDocumentId')?.trim() ?? '';
  const isLinkedPayment = Boolean(proformaId);
  const { toast } = useToast();
  const { user } = useUser();
  const { data: parties } = useParties();
  const { data: accounts } = useProjectBooks(projectId || undefined);
  const { data: chartOfAccounts } = useProjectChartOfAccounts(projectId || undefined);
  const { data: projectTaxes } = useProjectTaxes(projectId || undefined);
  const { project } = useSelectedProject(projectId || undefined);
  const { proforma, isLoading } = useDocumentProforma(proformaId || null);
  const [customerId, setCustomerId] = useState('');
  const [currency, setCurrency] = useState('NPR');
  const [incomeKind, setIncomeKind] = useState<IncomeKind>('goods');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('full');
  const [partialAmount, setPartialAmount] = useState('');
  const [lines, setLines] = useState<PaymentLine[]>([createPaymentLine()]);
  const [documentDiscount, setDocumentDiscount] = useState('0');
  const [date, setDate] = useState(getLocalDateInputValue);
  const [accountId, setAccountId] = useState('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const customerOptions = useMemo(() => (parties ?? []).map((party) => ({ value: party.id, label: `${party.name} (${party.type})` })), [parties]);
  const accountOptions = useMemo(() => (accounts ?? []).map((account) => ({ value: account.id, label: `${account.name} (${account.type})` })), [accounts]);
  const totals = useMemo(() => lines.reduce((sum, line) => {
    const result = calculatePaymentLine(line);
    return { subtotal: sum.subtotal + result.subtotal, discount: sum.discount + result.discount, taxable: sum.taxable + result.taxable, tax: sum.tax + result.tax, total: sum.total + result.total };
  }, { subtotal: 0, discount: 0, taxable: 0, tax: 0, total: 0 }), [lines]);
  const wholeDiscount = Math.min(Math.max(Number(documentDiscount) || 0, 0), Math.max(totals.subtotal - totals.discount, 0));
  const taxableAfterDiscount = Math.max(totals.subtotal - totals.discount - wholeDiscount, 0);
  const adjustedTax = totals.taxable > 0 ? totals.tax * taxableAfterDiscount / totals.taxable : 0;
  const adjustedTotals = { ...totals, discount: totals.discount + wholeDiscount, tax: adjustedTax, total: taxableAfterDiscount + adjustedTax };
  const issuerBranding = project?.details && typeof project.details === 'object' && !Array.isArray(project.details)
    ? (project.details as Record<string, unknown>).branding
    : undefined;
  const issuerTaxType = issuerBranding && typeof issuerBranding === 'object' && !Array.isArray(issuerBranding) && typeof (issuerBranding as Record<string, unknown>).taxType === 'string'
    ? String((issuerBranding as Record<string, unknown>).taxType).toUpperCase()
    : 'PAN';
  const payableAccountCode = issuerTaxType === 'VAT' ? '2300' : '2400';
  const payableAccount = chartOfAccounts?.find((account) => account.code === payableAccountCode);
  const customer = parties?.find((party) => party.id === customerId);
  const paidToDate = (proforma?.document?.events ?? [])
    .filter((event) => event.type === 'payment_recorded')
    .reduce((sum, event) => sum + Number(event.data?.amount ?? 0), 0);
  const remainingBalance = Math.max(Number(proforma?.total ?? 0) - paidToDate, 0);

  useEffect(() => {
    if (!proforma) return;
    setCustomerId(proforma.customer.id);
    setCurrency(proforma.currency);
    setLines(proforma.items.map((item) => ({
      id: item.id,
      name: item.name,
      quantity: String(item.quantity),
      unit: item.unit,
      rate: String(item.rate),
      discount: String(item.discountValue),
      tax: String(item.taxRate),
    })));
    const existingKind = proforma.document?.targetRelationships
      .flatMap((relationship) => relationship.targetDocument.events ?? [])
      .find((event) => event.type === 'payment_recorded' && (event.data?.incomeType === 'service' || event.data?.incomeType === 'goods'))?.data.incomeType;
    if (existingKind === 'goods' || existingKind === 'service') setIncomeKind(existingKind);
  }, [proforma]);

  useEffect(() => {
    if (proforma || !projectTaxes?.length) return;
    setLines((current) => current.map((line) => line.tax === '13' ? { ...line, tax: String(projectTaxes[0].rate) } : line));
  }, [proforma, projectTaxes]);

  // Update one item field and recalculate the summary from the edited rows.
  const updateLine = (lineId: string, field: keyof Omit<PaymentLine, 'id'>, value: string) => {
    setLines((current) => current.map((line) => line.id === lineId ? { ...line, [field]: value } : line));
  };

  // Save a balanced receipt, income, and tax payable journal entry.
  const savePayment = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const completedLines = lines.filter((line) => line.name.trim() && Number(line.quantity) > 0);
    if (!user || !customer || !accountId || !date || !completedLines.length) {
      toast({ name: 'app', state: 'error', title: 'Payment details incomplete', description: 'Choose a customer, add an item, select a deposit account, and enter the payment date.' });
      return;
    }
    if (isLinkedPayment && !proforma) {
      toast({ name: 'app', state: 'error', title: 'Proforma invoice unavailable', description: 'Reload the proforma invoice and try again.' });
      return;
    }
    const receivedAmount = isLinkedPayment
      ? paymentMode === 'full' ? remainingBalance : Number(partialAmount)
      : adjustedTotals.total;
    if (!Number.isFinite(receivedAmount) || receivedAmount <= 0 || (isLinkedPayment && (receivedAmount > remainingBalance || (paymentMode === 'partial' && receivedAmount >= remainingBalance)))) {
      toast({ name: 'app', state: 'error', title: 'Check payment amount', description: 'Enter a partial payment below the remaining balance, or choose full payment.' });
      return;
    }

    const grossAmount = isLinkedPayment ? Number(proforma!.total) : adjustedTotals.total;
    const taxAmount = isLinkedPayment
      ? Number(proforma!.taxTotal) * receivedAmount / grossAmount
      : adjustedTotals.tax;
    const revenueAmount = receivedAmount - taxAmount;
    const printableItems = (isLinkedPayment ? proforma!.items.map((item) => ({
      name: item.name,
      quantity: String(item.quantity),
      unit: item.unit,
      rate: Number(item.rate),
      discount: Number(item.discountValue),
      taxRate: Number(item.taxRate),
      amount: Number(item.amount),
    })) : completedLines.map((line) => {
      const result = calculatePaymentLine(line);
      return { name: line.name.trim(), quantity: line.quantity, unit: line.unit, rate: Number(line.rate) || 0, discount: result.discount, taxRate: Number(line.tax) || 0, amount: result.total };
    }));
    if (!isLinkedPayment && wholeDiscount > 0 && printableItems.length > 0) {
      printableItems[0].discount += wholeDiscount;
      printableItems[0].amount = Math.max(printableItems[0].amount - wholeDiscount, 0);
    }
    if (taxAmount > 0 && !payableAccount) {
      toast({ name: 'app', state: 'error', title: `${issuerTaxType === 'VAT' ? 'VAT' : 'Tax'} account unavailable`, description: 'The project chart of accounts has not loaded. Try again in a moment.' });
      return;
    }
    const selectedAccount = accounts?.find((account) => account.id === accountId);
    setIsSaving(true);
    try {
      const accountingLines = [
        {
          title: `Payment received · ${selectedAccount?.name ?? 'Cash or bank'}`,
          line_type_id: 'cash',
          currency,
          base_amount: receivedAmount,
          fin_book: accountId,
          fin_account: selectedAccount?.name ?? 'Payment account',
          reference_type: 'party',
          reference_id: customer.id,
        },
        {
          title: `${incomeKind === 'service' ? 'Service' : 'Sales'} income`,
          line_type_id: incomeKind === 'service' ? 'service' : 'sales',
          currency,
          base_amount: -revenueAmount,
          fin_account: `${incomeKind === 'service' ? '4200' : '4100'} · ${incomeKind === 'service' ? 'Service Revenue' : 'Sales Revenue'}`,
          details: { chartAccountId: chartOfAccounts?.find((account) => account.code === (incomeKind === 'service' ? '4200' : '4100'))?.id },
          reference_type: isLinkedPayment ? 'document' : 'party',
          reference_id: isLinkedPayment ? proformaId : customer.id,
        },
        ...(taxAmount > 0 ? [{
          title: 'Tax payable',
          line_type_id: issuerTaxType === 'VAT' ? 'vat_return' : 'tax_payable',
          currency,
          base_amount: -taxAmount,
          fin_account: `${payableAccount!.code} · ${payableAccount!.name}`,
          details: { chartAccountId: payableAccount!.id },
          reference_type: isLinkedPayment ? 'document' : 'party',
          reference_id: isLinkedPayment ? proformaId : customer.id,
        }] : []),
      ];
      const saved = await createTransaction({
        title: `Customer Payment · ${customer.name}`,
        description: note.trim() || undefined,
        transaction_type: 'income',
        category: 'receivable',
        status: 'paid',
        date,
        currency,
        total_amount: receivedAmount,
        total_paid: receivedAmount,
        balance_due: 0,
        partyId: customer.id,
        accountId,
        reference_number: reference.trim() || undefined,
        details: {
          documentType: 'customer-payment',
          entryKind: 'customer_payment',
          proformaId: isLinkedPayment ? proformaId : undefined,
          incomeType: incomeKind,
          paymentItems: printableItems,
          paymentSubtotal: isLinkedPayment ? Number(proforma!.subtotal) : totals.subtotal,
      paymentDiscount: isLinkedPayment ? Number(proforma!.discountAmount) : adjustedTotals.discount,
          paymentTax: taxAmount,
          paymentTotal: receivedAmount,
          taxLabel: 'Tax Payable',
        },
        userId: user.uid,
        lines: accountingLines,
      });

      if (isLinkedPayment) await updateDocumentLifecycle(proformaId, { action: 'record-payment', transactionId: saved.id });
      toast({ name: 'app', title: 'Customer payment recorded', description: `${currency} ${receivedAmount.toFixed(2)} received from ${customer.name}.` });
      router.push(isLinkedPayment
        ? `/documents/${encodeURIComponent(proformaId)}?type=proforma-invoice${projectId ? `&project=${encodeURIComponent(projectId)}` : ''}`
        : `/transactions/${encodeURIComponent(saved.id)}${projectId ? `?project=${encodeURIComponent(projectId)}` : ''}`);
    } catch (error) {
      toast({ name: 'app', state: 'error', title: 'Could not record customer payment', description: error instanceof Error ? error.message : 'Please try again.' });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLinkedPayment && isLoading) return <main className="mx-auto max-w-5xl p-6 text-sm text-muted-foreground">Loading proforma invoice…</main>;
  if (isLinkedPayment && !proforma) return <main className="mx-auto max-w-5xl space-y-4 p-6"><p>Proforma invoice not found.</p><LinkButton href={`/documents${projectId ? `?project=${encodeURIComponent(projectId)}` : ''}`}>Back to documents</LinkButton></main>;

  const backHref = isLinkedPayment
    ? `/documents/${encodeURIComponent(proformaId)}?type=proforma-invoice${projectId ? `&project=${encodeURIComponent(projectId)}` : ''}`
    : `/documents/add${projectId ? `?project=${encodeURIComponent(projectId)}` : ''}`;
  const payableLabel = 'Tax Payable';

  return (
    <main className="mx-auto max-w-6xl space-y-6">
      <LinkButton href={backHref} type="ghost" variant="tertiary" className="-ml-3 w-fit text-muted-foreground" preIcon={<ArrowLeft className="h-4 w-4" />}>{isLinkedPayment ? 'Back to proforma invoice' : 'Back to document types'}</LinkButton>
      <header className="space-y-1">
        <p className="text-sm font-medium text-primary">Sales{proforma ? ` · ${proforma.referenceNumber}` : ''}</p>
        <h1 className="text-3xl font-bold tracking-tight">Record Customer Payment</h1>
        <p className="text-muted-foreground">Record payment for goods sold or services provided, with tax accounted for separately.</p>
      </header>

      {proforma ? (
        <section className="grid gap-4 rounded-lg border bg-muted/20 p-5 sm:grid-cols-3">
          <div><p className="text-sm text-muted-foreground">Customer</p><p className="mt-1 font-medium">{proforma.customer.name}</p></div>
          <div><p className="text-sm text-muted-foreground">Proforma total</p><p className="mt-1 font-medium">{formatMoney(Number(proforma.total), currency)}</p></div>
          <div><p className="text-sm text-muted-foreground">Remaining balance</p><p className="mt-1 font-semibold">{formatMoney(remainingBalance, currency)}</p></div>
        </section>
      ) : null}

      <form onSubmit={savePayment} className="space-y-6">
        <section className="grid gap-5 rounded-lg border p-5 sm:grid-cols-2">
          <div className="space-y-2"><Label>Customer</Label>{proforma ? <Input value={proforma.customer.name} readOnly /> : <Combobox options={customerOptions} value={customerId} onChange={setCustomerId} placeholder="Choose a customer" searchPlaceholder="Search customers…" notFoundMessage="No customers found." />}</div>
          <div className="space-y-2"><Label htmlFor="payment-income-kind">Income type</Label><select id="payment-income-kind" value={incomeKind} onChange={(event) => setIncomeKind(event.target.value as IncomeKind)} className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="goods">Goods sold · Sales income</option><option value="service">Service provided · Service income</option></select></div>
          {!proforma ? <div className="space-y-2"><Label htmlFor="payment-currency">Currency</Label><select id="payment-currency" value={currency} onChange={(event) => setCurrency(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm">{['NPR', 'USD', 'INR', 'EUR', 'GBP'].map((value) => <option key={value} value={value}>{value}</option>)}</select></div> : null}
          <div className="space-y-2"><Label>Payment date</Label><DateChoiceInput value={date} onChange={setDate} /></div>
          <div className="space-y-2"><Label>Deposit to</Label><Combobox options={accountOptions} value={accountId} onChange={setAccountId} placeholder="Choose cash or bank account" searchPlaceholder="Search accounts…" notFoundMessage="No cash or bank accounts found." /></div>
          <div className="space-y-2"><Label htmlFor="payment-reference">Reference number <span className="text-muted-foreground">(Optional)</span></Label><Input id="payment-reference" value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Receipt or bank reference" /></div>
          {isLinkedPayment ? (
            <div className="space-y-2 sm:col-span-2">
              <Label>Payment amount</Label>
              <div className="grid gap-3 sm:grid-cols-2">
                <button type="button" onClick={() => setPaymentMode('full')} aria-pressed={paymentMode === 'full'} className={`rounded-md border p-4 text-left ${paymentMode === 'full' ? 'border-primary bg-primary/5 ring-2 ring-primary/20' : 'hover:bg-muted/40'}`}><span className="block font-medium">Full payment</span><span className="mt-1 block text-sm text-muted-foreground">Pay {formatMoney(remainingBalance, currency)}</span></button>
                <button type="button" onClick={() => setPaymentMode('partial')} aria-pressed={paymentMode === 'partial'} className={`rounded-md border p-4 text-left ${paymentMode === 'partial' ? 'border-primary bg-primary/5 ring-2 ring-primary/20' : 'hover:bg-muted/40'}`}><span className="block font-medium">Partial payment</span><span className="mt-1 block text-sm text-muted-foreground">Enter the amount received now</span></button>
              </div>
              {paymentMode === 'partial' ? <div className="mt-3 max-w-sm space-y-2"><Label htmlFor="partial-amount">Amount received ({currency})</Label><Input id="partial-amount" type="number" min="0.01" max={remainingBalance} step="0.01" value={partialAmount} onChange={(event) => setPartialAmount(event.target.value)} required /></div> : null}
            </div>
          ) : null}
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-4"><div><h2 className="text-lg font-semibold">Items</h2><p className="text-sm text-muted-foreground">Add the goods sold or services provided. Tax is posted to {payableLabel}.</p></div>{!proforma ? <Button htmlType="button" type="outlined" variant="primary" onClick={() => setLines((current) => [...current, createPaymentLine()])}><Plus className="mr-2 h-4 w-4" />Add item</Button> : null}</div>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[850px] text-sm">
              <thead className="bg-muted/50"><tr><th className="px-3 py-3 text-left">Item / service</th><th className="w-28 px-3 py-3 text-right">Quantity</th><th className="w-32 px-3 py-3 text-right">Rate</th><th className="w-28 px-3 py-3 text-right">Discount %</th><th className="w-24 px-3 py-3 text-right">Tax %</th><th className="w-36 px-3 py-3 text-right">Amount</th>{!proforma ? <th className="w-12" /> : null}</tr></thead>
              <tbody className="divide-y">
                {lines.map((line) => {
                  const result = calculatePaymentLine(line);
                  const disabled = Boolean(proforma);
                  return <tr key={line.id}>
                    <td className="min-w-56 px-3 py-2"><Input aria-label="Item or service name" value={line.name} disabled={disabled} onChange={(event) => updateLine(line.id, 'name', event.target.value)} placeholder="Describe goods or services" /></td>
                    <td className="px-3 py-2"><div className="flex items-center gap-1"><Input aria-label="Quantity" type="number" min="0.01" step="any" value={line.quantity} disabled={disabled} onChange={(event) => updateLine(line.id, 'quantity', event.target.value)} /><Input aria-label="Unit" className="w-16" value={line.unit} disabled={disabled} onChange={(event) => updateLine(line.id, 'unit', event.target.value)} /></div></td>
                    <td className="px-3 py-2"><Input aria-label="Rate" type="number" min="0" step="any" value={line.rate} disabled /></td>
                    <td className="px-3 py-2"><Input aria-label="Discount percentage" type="number" min="0" max="100" step="any" value={line.discount} disabled={disabled} onChange={(event) => updateLine(line.id, 'discount', event.target.value)} /></td>
                    <td className="px-3 py-2">{projectTaxes?.length ? <select aria-label="Tax rate" value={line.tax} disabled={disabled} onChange={(event) => updateLine(line.id, 'tax', event.target.value)} className="h-10 w-full rounded-md border bg-background px-2 text-sm"><option value="0">No tax</option>{projectTaxes.map((tax) => <option key={tax.id} value={String(tax.rate)}>{tax.name} · {tax.rate}%</option>)}</select> : <Input aria-label="Tax percentage" type="number" min="0" step="any" value={line.tax} disabled={disabled} onChange={(event) => updateLine(line.id, 'tax', event.target.value)} />}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-medium">{formatMoney(result.total, currency)}</td>
                    {!proforma ? <td className="px-2 py-2"><Button htmlType="button" type="ghost" variant="tertiary" size="icon" aria-label="Remove item" disabled={lines.length <= 1} onClick={() => setLines((current) => current.filter((item) => item.id !== line.id))}><Trash2 className="h-4 w-4" /></Button></td> : null}
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="ml-auto w-full max-w-sm space-y-2 rounded-lg bg-muted/50 p-4 text-sm">
          <div className="flex justify-between"><span>Subtotal</span><span>{formatMoney(proforma ? Number(proforma.subtotal) : totals.subtotal, currency)}</span></div>
          <div className="flex justify-between"><span>Item discounts</span><span>-{formatMoney(proforma ? Number(proforma.discountAmount) : totals.discount, currency)}</span></div>
          {!proforma ? <div className="flex items-center justify-between gap-3"><Label htmlFor="document-discount">Whole payment discount</Label><Input id="document-discount" aria-label="Whole payment discount" type="number" min="0" max={Math.max(totals.subtotal - totals.discount, 0)} step="0.01" className="w-36 text-right" value={documentDiscount} onChange={(event) => setDocumentDiscount(event.target.value)} /></div> : null}
          {!proforma && wholeDiscount > 0 ? <div className="flex justify-between"><span>Whole payment discount</span><span>-{formatMoney(wholeDiscount, currency)}</span></div> : null}
          <div className="flex justify-between"><span>Tax Payable</span><span>{formatMoney(proforma ? Number(proforma.taxTotal) : adjustedTotals.tax, currency)}</span></div>
          <div className="flex justify-between border-t pt-3 text-base font-bold"><span>Grand total</span><span>{formatMoney(proforma ? Number(proforma.total) : adjustedTotals.total, currency)}</span></div>
          {isLinkedPayment && paymentMode === 'partial' ? <div className="flex justify-between border-t pt-2 font-medium"><span>Received now</span><span>{formatMoney(Number(partialAmount) || 0, currency)}</span></div> : null}
        </section>

        <div className="space-y-2"><Label htmlFor="payment-note">Note <span className="text-muted-foreground">(Optional)</span></Label><Textarea id="payment-note" value={note} onChange={(event) => setNote(event.target.value)} rows={3} placeholder="Payment details" /></div>
        <footer className="flex items-center justify-between border-t pt-4"><LinkButton href={backHref} type="outlined" variant="primary">Cancel</LinkButton><Button htmlType="submit" disabled={isSaving || !accountId || (isLinkedPayment && remainingBalance <= 0) || (adjustedTotals.tax > 0 && !payableAccount)}>{isSaving ? <Loader className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Record payment</Button></footer>
      </form>
    </main>
  );
}
