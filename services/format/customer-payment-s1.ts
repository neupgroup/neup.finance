import { escapeHtml } from './html-to-pdf';

export type CustomerPaymentS1Data = {
  subject: string;
  customer: string;
  location?: string;
  phone?: string;
  address?: string;
  email?: string;
  taxNumber?: string;
  date: string;
  amount: number;
  subtotal: number;
  discount: number;
  tax: number;
  taxLabel: string;
  items: Array<{ name: string; quantity: string; unit?: string; rate: number; amount: number }>;
  currency: string;
  formatAmount: (amount: number, currency: string) => string;
};

// Render the first customer payment print format.
export function renderCustomerPaymentS1(data: CustomerPaymentS1Data) {
  const money = (value: number) => escapeHtml(data.formatAmount(value, data.currency));
  const amount = money(data.amount);
  const itemRows = data.items.map((item) => `<tr>
      <td>${escapeHtml(item.name)}</td>
      <td>${escapeHtml(`${item.quantity}${item.unit ? ` ${item.unit}` : ''}`)}</td>
      <td>${escapeHtml(new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(item.rate))}</td>
      <td>${money(item.amount)}</td>
    </tr>`).join('');
  const optionalLine = (value?: string) => value ? `<p>${escapeHtml(value)}</p>` : '';
  return `<p class="sales-document-heading">Customer Payment for ${escapeHtml(data.subject)}</p>
    <section class="billed-to">
      <p class="billed-to-label">Billed to:</p><p class="billed-customer">${escapeHtml(data.customer)}</p>
      ${optionalLine(data.location)}${optionalLine(data.phone)}${optionalLine(data.address)}${optionalLine(data.email)}${optionalLine(data.taxNumber)}
      <div class="sales-document-dates"><p><strong>Date:</strong> ${escapeHtml(data.date)}</p></div>
    </section>
    <table class="record-table sales-items-table"><thead><tr><th>Item</th><th>Quantity</th><th>Rate</th><th>Amount</th></tr></thead><tbody>${itemRows}</tbody></table>
    <table class="record-table totals-table"><tbody><tr><th>Subtotal</th><td>${money(data.subtotal)}</td></tr><tr><th>Discount</th><td>${money(data.discount)}</td></tr><tr><th>Tax Payable</th><td>${money(data.tax)}</td></tr><tr><th>Total received</th><td><strong>${amount}</strong></td></tr></tbody></table>`;
}
