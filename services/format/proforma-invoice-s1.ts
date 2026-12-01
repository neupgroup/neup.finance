import { escapeHtml } from './html-to-pdf';
import type { SalesDocumentFormatData } from './sales-document-types';

// Render the first proforma invoice print format.
export function renderProformaInvoiceS1(data: SalesDocumentFormatData) {
  const money = (amount: number) => escapeHtml(data.formatAmount(amount, data.currency));
  const optionalLine = (value?: string) => value ? `<p>${escapeHtml(value)}</p>` : '';
  const itemRows = data.items.map((item) => {
    const description = item.description?.trim() === item.quantity.trim() ? '' : item.description;
    const rate = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(item.rate || 0);
    return `<tr>
      <td>${escapeHtml(item.name)}${description ? `<br>${escapeHtml(description)}` : ''}</td>
      <td>${escapeHtml(item.quantity)}</td>
      <td>${escapeHtml(rate)}</td>
      <td>${money(item.amount)}</td>
    </tr>`;
  }).join('');
  return `<section class="billed-to">
      <p class="billed-to-label">Billed to:</p><p class="billed-customer proforma-customer">${escapeHtml(data.customer)}</p>
      ${optionalLine(data.location)}${optionalLine(data.phone)}${optionalLine(data.address)}${optionalLine(data.email)}${optionalLine(data.taxNumber)}
      <div class="proforma-due-date"><p>Due date: ${escapeHtml(data.dueDate)}</p></div>
    </section>
    <table class="record-table sales-items-table"><thead><tr><th>Item</th><th>Quantity</th><th>Rate</th><th>Amount</th></tr></thead><tbody>${itemRows}</tbody></table>
    <table class="record-table totals-table"><tbody><tr><th>Subtotal</th><td>${money(data.subtotal)}</td></tr><tr><th>Discount</th><td>${money(data.discount)}</td></tr><tr><th>Tax</th><td>${money(data.tax)}</td></tr><tr><th>Total</th><td><strong>${money(data.total)}</strong></td></tr></tbody></table>
    ${data.notes ? `<h2 class="record-section-title">Notes</h2><p>${escapeHtml(data.notes)}</p>` : ''}${data.terms ? `<h2 class="record-section-title">Terms and Conditions</h2><p>${escapeHtml(data.terms)}</p>` : ''}`;
}
