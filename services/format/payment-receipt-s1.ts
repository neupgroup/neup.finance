import { escapeHtml } from './html-to-pdf';

export type PaymentReceiptS1Data = {
  amountInWords: string;
  amount: string;
  currency: string;
  date: string;
  title: string;
  partyName: string;
  paymentMethod: string;
  taxType?: string;
  taxNumber?: string;
  contacts: string[];
  cashAccount: boolean;
  accountName: string;
};

// Render the first payment receipt voucher print format.
export function renderPaymentReceiptS1(data: PaymentReceiptS1Data) {
  const dotted = (value: string) => `<span class="value">${escapeHtml(value)}</span>`;
  const taxLine = data.taxNumber ? `<div>${escapeHtml(data.taxType || 'PAN')}: ${dotted(data.taxNumber)}</div>` : '';
  const contactLines = data.contacts.map((contact) => `<div>${dotted(contact)}</div>`).join('');
  return `<p class="intro">Received a sum of:</p>
    <div class="receipt-lines">
      <div>${dotted(`${data.currency === 'NPR' ? 'NRS' : data.currency} ${data.amountInWords} only (${data.amount})`)}</div>
      <div><strong>On</strong> ${dotted(data.date)}</div>
      <div><strong>For</strong> ${dotted(data.title)}</div>
    </div>
    <div class="from"><strong>From:</strong><div class="partyline">${dotted(data.partyName)} by ${dotted(data.paymentMethod)}</div>${taxLine}${contactLines}</div>
    <div class="verify">${data.cashAccount ? `<div>Received by: ${escapeHtml(data.accountName)}</div>` : ''}<div><strong>Verified by:</strong> ${escapeHtml(data.accountName)}</div><div class="signature">Signature</div></div>`;
}
