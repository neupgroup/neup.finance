import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@neup/core/database/prisma';
import { canAccess, getProjectAccess } from '@/server/access';

import { createFinanceDocumentPdf, escapeHtml, type PdfLine } from '@/services/format/html-to-pdf';
import { renderBankTransactionS1 } from '@/services/format/bank-transaction-s1';
import { renderCustomerPaymentS1 } from '@/services/format/customer-payment-s1';
import { renderInvoiceS1 } from '@/services/format/invoice-s1';
import { renderPaymentReceiptS1 } from '@/services/format/payment-receipt-s1';
import { renderProformaInvoiceS1 } from '@/services/format/proforma-invoice-s1';
import { renderQuotationS1 } from '@/services/format/quotation-s1';
import { renderSalesOrderS1 } from '@/services/format/sales-order-s1';
import type { SalesDocumentFormatData } from '@/services/format/sales-document-types';

// Normalize branding values so saved line breaks do not split words in the PDF header.
function normalizeBrandingText(value: string) {
  return value.replace(/\s+/g, ' ').trim();
}

// Resolve the issuer's tax registration label from project branding settings.
function getIssuerTaxLabel(branding?: Record<string, unknown>) {
  return typeof branding?.taxType === 'string' && branding.taxType.trim().toUpperCase() === 'VAT' ? 'VAT' : 'PAN';
}

// Format a value as a currency amount for the printable document.
function formatAmount(amount: number, currency: string) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
}

// Spell out the whole-number portion of an amount for receipt vouchers.
function amountInWords(amount: number) {
  const small = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const underThousand = (value: number): string => value < 20
    ? small[value]
    : value < 100
      ? `${tens[Math.floor(value / 10)]}${value % 10 ? ` ${small[value % 10]}` : ''}`
      : `${small[Math.floor(value / 100)]} hundred${value % 100 ? ` ${underThousand(value % 100)}` : ''}`;
  const whole = Math.floor(Math.abs(amount));
  if (!whole) return 'Zero';
  let remainder = whole;
  const parts: string[] = [];
  for (const [scale, label] of [[1_000_000_000, 'billion'], [1_000_000, 'million'], [1_000, 'thousand'], [1, '']] as const) {
    const group = Math.floor(remainder / scale);
    if (group) {
      const words = underThousand(group);
      const capitalized = words.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
      parts.push(`${capitalized}${label ? ` ${label}` : ''}`);
    }
    remainder %= scale;
  }
  return parts.join(' ');
}

// Serve an authenticated transaction document as an inline PDF in the browser.
export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const access = await getProjectAccess(request);
  const { id: routeId } = await context.params;
  const query = request.nextUrl.searchParams;
  const id = query.get('id') || routeId;
  const source = query.get('source');
  const type = query.get('type') || 'payment_voucher';
  const bankSource = source === 'banktransaction' || type === 'bank-transaction';
  if (!access || !canAccess(access, bankSource ? 'books.read' : 'transactions.read')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const lines: PdfLine[] = [];
  let companyLogo: string | null = null;
  let companyName = 'Company';
  let companyInfo: string[] = [];
  let customBody: string | undefined;
  let customHeaderRight: string | undefined;
  const salesDocumentTypes = ['quotation', 'sales-order', 'proforma-invoice', 'invoice'];
  if (type === 'customer-payment') {
    const paymentDocument = await prisma.document.findFirst({ where: { id, projectId: access.projectId, type }, include: { events: { orderBy: { createdAt: 'desc' } } } });
    const paymentEvent = paymentDocument?.events.find((event) => typeof event.data === 'object' && event.data !== null && 'transactionId' in event.data);
    const transactionId = paymentEvent?.data && typeof paymentEvent.data === 'object' && 'transactionId' in paymentEvent.data ? String(paymentEvent.data.transactionId) : '';
    if (!transactionId) return NextResponse.json({ error: 'Customer payment not found' }, { status: 404 });
    const payment = await prisma.transaction.findFirst({ where: { id: transactionId, projectId: access.projectId }, include: { lines: { orderBy: { sortOrder: 'asc' } } } });
    if (!payment) return NextResponse.json({ error: 'Customer payment not found' }, { status: 404 });
    const paymentDetails = payment.details && typeof payment.details === 'object' && !Array.isArray(payment.details) ? payment.details as Record<string, unknown> : {};
    const paymentItems = Array.isArray(paymentDetails.paymentItems) ? paymentDetails.paymentItems.flatMap((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
      const row = item as Record<string, unknown>;
      return [{ name: String(row.name ?? ''), quantity: String(row.quantity ?? '1'), unit: typeof row.unit === 'string' ? row.unit : undefined, rate: Number(row.rate ?? 0), amount: Number(row.amount ?? 0) }];
    }) : [];
    const partyId = typeof paymentDetails.partyId === 'string' ? paymentDetails.partyId : '';
    const customer = partyId ? await prisma.party.findFirst({ where: { id: partyId, projectId: access.projectId }, include: { contacts: true } }) : null;
    const project = await prisma.project.findUnique({ where: { id: access.projectId }, select: { name: true, details: true } });
    const branding = project?.details && typeof project.details === 'object' && 'branding' in project.details ? (project.details as { branding?: Record<string, unknown> }).branding : undefined;
    companyName = normalizeBrandingText(project?.name || 'Company');
    companyLogo = typeof branding?.logo === 'string' ? branding.logo : null;
    companyInfo = [
      ...(typeof branding?.panNumber === 'string' ? [`${getIssuerTaxLabel(branding)}: ${normalizeBrandingText(branding.panNumber)}`] : []),
      ...(typeof branding?.location === 'string' ? [normalizeBrandingText(branding.location)] : []),
      ...([branding?.phone, branding?.email].some((entry) => typeof entry === 'string' && entry.trim()) ? [[branding?.phone, branding?.email].filter((entry): entry is string => typeof entry === 'string' && Boolean(entry.trim())).map(normalizeBrandingText).join(' | ')] : []),
    ];
    const contacts = customer?.contacts ?? [];
    const location = contacts.find((contact) => contact.type === 'location')?.value;
    const address = contacts.find((contact) => contact.type === 'address')?.value;
    const phone = contacts.find((contact) => contact.type === 'phone')?.value;
    const email = contacts.find((contact) => contact.type === 'email')?.value;
    const taxInfo = customer?.taxinfo && typeof customer.taxinfo === 'object' && !Array.isArray(customer.taxinfo) ? customer.taxinfo as Record<string, unknown> : {};
    const taxNumber = typeof taxInfo.taxNumber === 'string' ? `${typeof taxInfo.taxType === 'string' ? taxInfo.taxType : 'PAN'}: ${taxInfo.taxNumber}` : '';
    const title = 'Customer Payment';
    const paidDate = payment.transactionDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
    customHeaderRight = `<strong>NO. ${escapeHtml(payment.referenceNumber || payment.id)}</strong>`;
    customBody = renderCustomerPaymentS1({
      subject: payment.title,
      customer: customer?.name || 'Customer',
      location,
      phone,
      address,
      email,
      taxNumber,
      date: paidDate,
      amount: Number(payment.finalAmount),
      subtotal: Number(paymentDetails.paymentSubtotal ?? payment.finalAmount),
      discount: Number(paymentDetails.paymentDiscount ?? 0),
      tax: Number(paymentDetails.paymentTax ?? 0),
      taxLabel: typeof paymentDetails.taxLabel === 'string' ? paymentDetails.taxLabel : 'Tax Payable',
      items: paymentItems.length ? paymentItems : [{ name: payment.title, quantity: '1', rate: Number(payment.finalAmount), amount: Number(payment.finalAmount) }],
      currency: payment.currency,
      formatAmount,
    });
    lines.push({ text: title });
    lines.push({ text: payment.title });
  }
  if (salesDocumentTypes.includes(type)) {
    const document = await prisma.document.findFirst({
      where: { id, projectId: access.projectId, type },
      include: {
        quotation: { include: { customer: { include: { contacts: true } }, items: { orderBy: { sortIndex: 'asc' } } } },
        salesOrder: { include: { customer: { include: { contacts: true } }, items: { orderBy: { sortIndex: 'asc' } } } },
        proforma: { include: { customer: { include: { contacts: true } }, items: { orderBy: { sortIndex: 'asc' } } } },
        invoice: { include: { customer: { include: { contacts: true } }, items: { orderBy: { sortIndex: 'asc' } } } },
      },
    });
    const salesRecord = type === 'quotation' ? document?.quotation
      : type === 'sales-order' ? document?.salesOrder
        : type === 'proforma-invoice' ? document?.proforma
          : document?.invoice;
    if (!salesRecord) return NextResponse.json({ error: 'Document not found' }, { status: 404 });

    const project = await prisma.project.findUnique({ where: { id: access.projectId }, select: { name: true, details: true } });
    const branding = project?.details && typeof project.details === 'object' && 'branding' in project.details
      ? (project.details as { branding?: Record<string, unknown> }).branding
      : undefined;
    companyName = normalizeBrandingText(project?.name || 'Company');
    companyLogo = typeof branding?.logo === 'string' ? branding.logo : null;
    companyInfo = [
      ...(typeof branding?.panNumber === 'string' ? [`${getIssuerTaxLabel(branding)}: ${normalizeBrandingText(branding.panNumber)}`] : []),
      ...(typeof branding?.location === 'string' ? [normalizeBrandingText(branding.location)] : []),
      ...([branding?.phone, branding?.email].some((entry) => typeof entry === 'string' && entry.trim())
        ? [[branding?.phone, branding?.email].filter((entry): entry is string => typeof entry === 'string' && Boolean(entry.trim())).map(normalizeBrandingText).join(' | ')]
        : []),
    ];
    const documentTitle = type.replaceAll('-', ' ').replace(/\b\w/g, (character) => character.toUpperCase());
    customHeaderRight = type === 'proforma-invoice'
      ? `<strong>${escapeHtml(documentTitle)}</strong><p>Ref. ${escapeHtml(salesRecord.referenceNumber)}</p><p>${escapeHtml(salesRecord.date.toLocaleDateString())}</p>`
      : `<strong>NO. ${escapeHtml(salesRecord.referenceNumber)}</strong>`;
    const details = salesRecord.details && typeof salesRecord.details === 'object' && !Array.isArray(salesRecord.details)
      ? salesRecord.details as Record<string, unknown>
      : {};
    const description = (value: unknown) => typeof value === 'string' ? value : '';
    const money = (amount: number, currency: string) => formatAmount(amount, currency);
    const currency = salesRecord.currency;
    const deadline = 'expires' in salesRecord ? salesRecord.expires : salesRecord.dueDate;
    const contacts = salesRecord.customer.contacts;
    const location = contacts.find((contact) => contact.type === 'location')?.value;
    const address = contacts.find((contact) => contact.type === 'address')?.value;
    const phone = contacts.find((contact) => contact.type === 'phone')?.value;
    const email = contacts.find((contact) => contact.type === 'email')?.value;
    const taxInfo = salesRecord.customer.taxinfo && typeof salesRecord.customer.taxinfo === 'object' && !Array.isArray(salesRecord.customer.taxinfo) ? salesRecord.customer.taxinfo as Record<string, unknown> : {};
    const taxNumber = typeof taxInfo.taxNumber === 'string' ? `${typeof taxInfo.taxType === 'string' ? taxInfo.taxType : 'PAN'}: ${taxInfo.taxNumber}` : '';
    const subject = salesRecord.subject.replace(new RegExp(`^${documentTitle}\\s+for\\s+`, 'i'), '');
    const salesDocumentData: SalesDocumentFormatData = {
      documentTitle,
      subject,
      customer: salesRecord.customer.name,
      location,
      phone,
      address,
      email,
      taxNumber,
      date: salesRecord.date.toLocaleDateString(),
      dueDate: deadline.toLocaleDateString(),
      items: salesRecord.items.map((item) => ({
        name: item.name,
        description: item.description,
        quantity: `${item.quantity} ${item.unit}`,
        rate: Number(item.rate),
        amount: Number(item.quantity) * Number(item.rate),
      })),
      currency,
      subtotal: Number(salesRecord.subtotal),
      discount: Number(salesRecord.discountAmount),
      tax: Number(salesRecord.taxTotal),
      total: Number(salesRecord.total),
      notes: typeof details.notes === 'string' ? details.notes : undefined,
      terms: typeof details.terms === 'string' ? details.terms : undefined,
      formatAmount: money,
    };
    customBody = type === 'quotation'
      ? renderQuotationS1(salesDocumentData)
      : type === 'sales-order'
        ? renderSalesOrderS1(salesDocumentData)
        : type === 'proforma-invoice'
          ? renderProformaInvoiceS1(salesDocumentData)
          : renderInvoiceS1(salesDocumentData);
    lines.push({ text: companyName });
    lines.push({ text: documentTitle });
    lines.push({ text: salesRecord.subject });
    lines.push({ text: `Reference: ${salesRecord.referenceNumber}` });
    lines.push({ text: `Customer: ${salesRecord.customer.name}` });
    lines.push({ text: `Total: ${money(Number(salesRecord.total), currency)}` });
  }
  if (bankSource) {
    const accountId = query.get('accountId');
    if (!accountId) return NextResponse.json({ error: 'Account is required' }, { status: 400 });
    const record = await prisma.finAccountTransaction.findFirst({
      where: { id, finAccountId: accountId, finAccount: { projectId: access.projectId } },
      include: { party: { include: { contacts: true } }, finAccount: true },
    });
    if (!record) return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
    const project = await prisma.project.findUnique({ where: { id: access.projectId }, select: { name: true, details: true } });
    const accountProfile = await prisma.account.findUnique({ where: { id: access.accountId }, select: { displayName: true } });
    const branding = project?.details && typeof project.details === 'object' && 'branding' in project.details
      ? (project.details as { branding?: Record<string, unknown> }).branding
      : undefined;
    companyName = normalizeBrandingText(project?.name || 'Company');
    companyLogo = typeof branding?.logo === 'string' ? branding.logo : null;
    const partyName = record.party?.name || '—';
    const date = `${record.activityOn.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })}, ${record.activityOn.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
    const amount = formatAmount(Number(record.amount), record.currency);
    const titles: Record<string, string> = { payment_advise: 'Payment Advice', payment_receipt: 'Payment Receipt', payment_voucher: 'Payment Voucher', receipt_voucher: 'Receipt Voucher', 'bank-transaction': 'Transaction Record' };
    const headerDate = record.activityOn.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
    customHeaderRight = `<strong>${escapeHtml(titles[type] || 'Payment Document')}</strong><p>${escapeHtml(headerDate)}</p>`;
    lines.push({ text: companyName, size: 20, bold: true, gap: 32 });
    companyInfo = [
      ...(typeof branding?.panNumber === 'string' ? [`${getIssuerTaxLabel(branding)}: ${normalizeBrandingText(branding.panNumber)}`] : []),
      ...(typeof branding?.location === 'string' ? [normalizeBrandingText(branding.location)] : []),
      ...([branding?.phone, branding?.email].some((entry) => typeof entry === 'string' && entry.trim())
        ? [[branding?.phone, branding?.email].filter((entry): entry is string => typeof entry === 'string' && Boolean(entry.trim())).map(normalizeBrandingText).join(' | ')]
        : []),
    ];
    lines.push({ text: titles[type] || 'Payment Document', size: 16, bold: true, gap: 36 });
    if (type === 'bank-transaction') {
      const details = record.details && typeof record.details === 'object' && !Array.isArray(record.details) ? record.details as Record<string, unknown> : {};
      const detailText = (keys: string[], fallback = '—') => {
        for (const key of keys) {
          const value = details[key];
          if (typeof value === 'string' && value.trim()) return normalizeBrandingText(value);
        }
        return fallback;
      };
      const category = detailText(['category'], '—').replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
      const paymentMethod = detailText(['paymentMethod', 'payment_method', 'method', 'channel']);
      const reference = detailText(['reference', 'referenceNumber', 'reference_number', 'externalReference']);
      const status = record.status === 'active' ? 'Completed' : record.status === 'reviewRequired' ? 'Review Required' : 'Draft';
      customBody = renderBankTransactionS1({
        amount,
        direction: record.direction === 'in' ? 'Money In' : 'Money Out',
        account: record.finAccount.name,
        id,
        date,
        counterparty: partyName,
        paymentMethod,
        reference,
        category,
        status,
      });
    } else if (type === 'receipt_voucher') {
      const words = amountInWords(Number(record.amount));
      const accountMethod = record.finAccount.type === 'Bank' ? 'Bank Payment' : record.finAccount.type;
      const tax = record.party?.taxinfo && typeof record.party.taxinfo === 'object' ? record.party.taxinfo as Record<string, unknown> : {};
      customHeaderRight = `<strong>Receipt Voucher</strong><p>${escapeHtml(date)}</p><p>Reference: ${escapeHtml(id)}</p>`;
      customBody = renderPaymentReceiptS1({
        amountInWords: words,
        amount,
        currency: record.currency,
        date,
        title: record.title,
        partyName,
        paymentMethod: accountMethod,
        taxType: typeof tax.taxType === 'string' ? tax.taxType : undefined,
        taxNumber: typeof tax.taxNumber === 'string' ? tax.taxNumber : undefined,
        contacts: (record.party?.contacts ?? []).map((contact) => `${contact.type}: ${contact.value}`),
        cashAccount: record.finAccount.type === 'Cash',
        accountName: accountProfile?.displayName || '________________',
      });
      lines.push({ text: 'Receipt Voucher', size: 16, bold: true, gap: 36 });
      lines.push({ text: `Reference: ${id}` });
      lines.push({ text: date });
      lines.push({ text: 'Received a sum of:' });
      lines.push({ text: `${record.currency === 'NPR' ? 'NRS' : record.currency} ${words} only (${amount})` });
      lines.push({ text: `On: ${date}` });
      lines.push({ text: `For: ${record.title}` });
      lines.push({ text: `From: ${partyName} by ${accountMethod}` });
      if (record.party?.taxinfo && typeof record.party.taxinfo === 'object') {
        const tax = record.party.taxinfo as Record<string, unknown>;
        if (typeof tax.taxNumber === 'string') lines.push({ text: `${String(tax.taxType || 'PAN')}: ${tax.taxNumber}` });
      }
      for (const contact of record.party?.contacts ?? []) lines.push({ text: `${contact.type}: ${contact.value}` });
      if (record.finAccount.type === 'Cash') lines.push({ text: `Received by: ${accountProfile?.displayName || '________________'}`, gap: 180 });
      lines.push({ text: `Verified by: ${accountProfile?.displayName || '________________'}`, gap: record.finAccount.type === 'Cash' ? 18 : 180 });
      lines.push({ text: 'Signature: _____________________________________________' });
    } else {
      lines.push({ text: `Date: ${date}` });
      lines.push({ text: `${record.direction === 'in' ? 'From' : 'To'}: ${partyName}` });
      lines.push({ text: `Amount: ${amount}`, size: 14, bold: true, gap: 28 });
      lines.push({ text: `Reference: ${record.title}` });
      lines.push({ text: `Payment method: ${record.finAccount.name}` });
      if (record.description) lines.push({ text: `Details: ${record.description}`, gap: 28 });
      lines.push({ text: 'Authorized by: ________________________________________', gap: 180 });
      lines.push({ text: 'Signature: _____________________________________________' });
    }
  } else if (!salesDocumentTypes.includes(type) && type !== 'customer-payment') {
    const record = await prisma.transaction.findFirst({ where: { id, projectId: access.projectId }, include: { lines: true, project: true } });
    if (!record) return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
    const projectDetails = record.project.details && typeof record.project.details === 'object' && !Array.isArray(record.project.details)
      ? record.project.details as Record<string, unknown>
      : {};
    const branding = projectDetails.branding && typeof projectDetails.branding === 'object' && !Array.isArray(projectDetails.branding)
      ? projectDetails.branding as Record<string, unknown>
      : undefined;
    companyName = normalizeBrandingText(record.project.name || 'Company');
    companyLogo = typeof branding?.logo === 'string' ? branding.logo : null;
    companyInfo = [
      ...(typeof branding?.panNumber === 'string' ? [`${getIssuerTaxLabel(branding)}: ${normalizeBrandingText(branding.panNumber)}`] : []),
      ...(typeof branding?.location === 'string' ? [normalizeBrandingText(branding.location)] : []),
      ...([branding?.phone, branding?.email].some((entry) => typeof entry === 'string' && entry.trim())
        ? [[branding?.phone, branding?.email].filter((entry): entry is string => typeof entry === 'string' && Boolean(entry.trim())).map(normalizeBrandingText).join(' | ')]
        : []),
    ];
    const documentTitle = type.replaceAll('_', ' ').replace(/\b\w/g, (character) => character.toUpperCase());
    customHeaderRight = `<strong>${escapeHtml(documentTitle)}</strong><p>${escapeHtml(record.transactionDate.toLocaleDateString())}</p>`;
    lines.push({ text: companyName, size: 20, bold: true, gap: 32 });
    lines.push({ text: type.replaceAll('_', ' ').replace(/\b\w/g, (character) => character.toUpperCase()), size: 16, bold: true, gap: 36 });
    lines.push({ text: record.title, size: 13, bold: true });
    lines.push({ text: `Date: ${record.transactionDate.toLocaleDateString()}` });
    lines.push({ text: `Status: ${record.status}` });
    lines.push({ text: `Amount: ${formatAmount(Number(record.finalAmount), record.currency)}`, size: 14, bold: true, gap: 28 });
    if (record.description) lines.push({ text: record.description });
    for (const item of record.lines) lines.push({ text: `${item.title}: ${formatAmount(Number(item.baseAmount), item.currency)}` });
  }

  const pdf = await createFinanceDocumentPdf(lines, { companyLogo, companyName, companyInfo, customBody, customHeaderRight });
  return new NextResponse(pdf, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${type.replace(/[^a-z0-9_-]/gi, '-')}-${id}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
