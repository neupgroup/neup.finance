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
  currency: string;
  formatAmount: (amount: number, currency: string) => string;
};

// Render the first customer payment print format.
export function renderCustomerPaymentS1(data: CustomerPaymentS1Data) {
  const amount = escapeHtml(data.formatAmount(data.amount, data.currency));
  const optionalLine = (value?: string) => value ? `<p>${escapeHtml(value)}</p>` : '';
  return `<p class="sales-document-heading">Customer Payment for ${escapeHtml(data.subject)}</p>
    <section class="billed-to">
      <p class="billed-to-label">Billed to:</p><p class="billed-customer">${escapeHtml(data.customer)}</p>
      ${optionalLine(data.location)}${optionalLine(data.phone)}${optionalLine(data.address)}${optionalLine(data.email)}${optionalLine(data.taxNumber)}
      <div class="sales-document-dates"><p><strong>Date:</strong> ${escapeHtml(data.date)}</p></div>
    </section>
    <table class="record-table sales-items-table"><thead><tr><th>Item</th><th>Quantity</th><th>Rate</th><th>Amount</th></tr></thead><tbody><tr><td>${escapeHtml(data.subject)}</td><td>1</td><td>${amount}</td><td>${amount}</td></tr></tbody></table>
    <table class="record-table totals-table"><tbody><tr><th>Total</th><td><strong>${amount}</strong></td></tr></tbody></table>`;
}
