import { escapeHtml } from './html-to-pdf';

export type BankTransactionS1Data = {
  amount: string;
  direction: string;
  account: string;
  id: string;
  date: string;
  counterparty: string;
  paymentMethod: string;
  reference: string;
  category: string;
  status: string;
};

// Render the first bank transaction print format.
export function renderBankTransactionS1(data: BankTransactionS1Data) {
  return `<section class="record-summary">
      <p class="eyebrow">TRANSACTION AMOUNT</p>
      <p class="amount">${escapeHtml(data.amount)}</p>
      <p class="flow">${escapeHtml(data.direction)} · ${escapeHtml(data.account)}</p>
    </section>
    <h2 class="record-section-title">More Information</h2>
    <table class="record-table"><tbody>
      <tr><th>Transaction ID</th><td>${escapeHtml(data.id)}</td></tr>
      <tr><th>Transaction date</th><td>${escapeHtml(data.date)}</td></tr>
      <tr><th>Account</th><td>${escapeHtml(data.account)}</td></tr>
      <tr><th>Counterparty</th><td>${escapeHtml(data.counterparty)}</td></tr>
      <tr><th>Payment method</th><td>${escapeHtml(data.paymentMethod)}</td></tr>
      <tr><th>Reference</th><td>${escapeHtml(data.reference)}</td></tr>
      <tr><th>Category</th><td>${escapeHtml(data.category)}</td></tr>
      <tr><th>Status</th><td>${escapeHtml(data.status)}</td></tr>
    </tbody></table>`;
}
