import { escapeHtml } from './html-to-pdf';
import type { SalesDocumentFormatData } from './sales-document-types';

// Render the first proforma invoice print format.
export function renderProformaInvoiceS1(data: SalesDocumentFormatData) {
  const money = (amount: number) => escapeHtml(data.formatAmount(amount, data.currency));
  const optionalLine = (value?: string) => value ? `<p>${escapeHtml(value)}</p>` : '';
  return `<p class="sales-document-heading">Proforma Invoice for ${escapeHtml(data.subject)}</p>
    <section class="billed-to">
      <p class="billed-to-label">Billed to:</p><p class="billed-customer">${escapeHtml(data.customer)}</p>
      ${optionalLine(data.location)}${optionalLine(data.phone)}${optionalLine(data.address)}${optionalLine(data.email)}${optionalLine(data.taxNumber)}
      <div class="sales-document-dates"><p><strong>Date:</strong> ${escapeHtml(data.date)}</p><p><strong>Due date:</strong> ${escapeHtml(data.dueDate)}</p></div>
    </section>
    <table class="record-table sales-items-table"><thead><tr><th>Item</th><th>Quantity</th><th>Rate</th><th>Amount</th></tr></thead><tbody>${data.items.map((item) => `<tr><td>${escapeHtml(item.name)}${item.description ? `<br>${escapeHtml(item.description)}` : ''}</td><td>${escapeHtml(item.quantity)}</td><td>${escapeHtml(new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(item.rate || 0))}</td><td>${money(item.amount)}</td></tr>`).join('')}</tbody></table>
    <table class="record-table totals-table"><tbody><tr><th>Subtotal</th><td>${money(data.subtotal)}</td></tr><tr><th>Discount</th><td>${money(data.discount)}</td></tr><tr><th>Tax</th><td>${money(data.tax)}</td></tr><tr><th>Total</th><td><strong>${money(data.total)}</strong></td></tr></tbody></table>
    ${data.notes ? `<h2 class="record-section-title">Notes</h2><p>${escapeHtml(data.notes)}</p>` : ''}${data.terms ? `<h2 class="record-section-title">Terms and Conditions</h2><p>${escapeHtml(data.terms)}</p>` : ''}`;
}
