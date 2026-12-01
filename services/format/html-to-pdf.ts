import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

export type PdfLine = { text: string; size?: number; bold?: boolean; gap?: number };
export type FinanceDocumentOptions = {
  companyLogo?: string | null;
  companyName?: string;
  companyInfo?: string[];
  customBody?: string;
  customHeaderRight?: string;
};

const runFile = promisify(execFile);

// Escape dynamic text before placing it into the printable HTML document.
export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
}

// Find the generated Outfit font in the local Next.js development output.
async function getOutfitFontDataUrl() {
  if (process.env.NODE_ENV !== 'development') return null;
  const cwd = process.cwd();
  for (const manifestPath of ['.next/dev/server/next-font-manifest.json', '.next/server/next-font-manifest.json']) {
    try {
      const manifest = JSON.parse(await readFile(path.join(cwd, manifestPath), 'utf8')) as { app?: Record<string, string[]> };
      const fontAsset = Object.values(manifest.app ?? {}).flat().find((asset) => asset.endsWith('.woff2'));
      if (!fontAsset) continue;
      for (const assetPath of [path.join(cwd, '.next/dev', fontAsset), path.join(cwd, '.next', fontAsset)]) {
        try {
          const font = await readFile(/*turbopackIgnore: true*/ assetPath);
          return `data:font/woff2;base64,${font.toString('base64')}`;
        } catch {
          // Try the next generated font location.
        }
      }
    } catch {
      // Try the next generated font manifest.
    }
  }
  return null;
}

// Build the shared A4 HTML shell used for finance document PDFs.
export async function createFinanceDocumentPdf(lines: PdfLine[], options: FinanceDocumentOptions = {}) {
  const outfitFont = await getOutfitFontDataUrl();
  const logo = options.companyLogo ? `<img class="logo" src="${escapeHtml(options.companyLogo)}" alt="Company logo" />` : '<div class="logo-mark">N</div>';
  const companyInfo = (options.companyInfo ?? []).map((value, index, values) => `<p${index === values.length - 1 && values.length >= 2 ? ' class="contact-row"' : ''}>${escapeHtml(value)}</p>`).join('');
  const content = options.customBody ?? lines.slice(1).map((line) => `<p style="font-size:${line.size ?? 15}px;font-weight:${line.bold ? 700 : 400};margin-top:${line.gap ?? 10}px">${escapeHtml(line.text)}</p>`).join('');
  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <style>
      @font-face {
        font-family: Outfit;
        src: url('${outfitFont ?? ''}') format('woff2');
        font-style: normal;
        font-weight: 100 900;
        font-display: block;
      }

      @page { size: A4; margin: 14mm; }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        background: #e2e8f0;
        color: #0f172a;
        font-family: Outfit, ui-sans-serif, system-ui, sans-serif;
        font-kerning: normal;
        font-feature-settings: normal;
        font-synthesis: none;
        letter-spacing: normal;
        word-spacing: normal;
        -webkit-font-smoothing: antialiased;
      }

      .sheet {
        display: flex;
        width: 210mm;
        min-height: 269mm;
        margin: 0 auto;
        padding: 12mm 14mm;
        flex-direction: column;
        background: #fff;
        box-shadow: 0 16px 48px #0f172a22;
      }

      header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
        padding-bottom: 16px;
        border-bottom: 1px solid #cbd5e1;
      }
      .brand {
        display: flex;
        width: calc(100% - 64mm);
        min-width: 0;
        flex-direction: column;
        align-items: flex-start;
        gap: 10px;
      }
      .logo, .logo-mark {
        width: 52px;
        height: 52px;
        padding: 3px;
        border: 1px dotted #64748b;
        border-radius: 4px;
      }
      .logo { object-fit: contain; }
      .logo-mark {
        display: grid;
        place-items: center;
        background: #0f172a;
        color: #fff;
        font-size: 22px;
        font-weight: 700;
      }
      .company {
        margin: 0 0 6px;
        font-size: 15px;
        font-weight: 700;
        letter-spacing: normal;
        line-height: 1.3;
      }
      .company-info {
        max-width: 100%;
        font-family: Outfit, ui-sans-serif, system-ui, sans-serif;
        letter-spacing: normal;
        word-spacing: normal;
      }
      .company-info p {
        margin: 1px 0 0;
        color: #64748b;
        font-size: 15px;
        font-weight: 400;
        line-height: 1.57;
        white-space: normal;
        word-break: normal;
        overflow-wrap: normal;
        letter-spacing: normal;
      }
      .company-info .contact-row { display: flex; gap: 10px; white-space: nowrap; }
      .header-right {
        min-width: 58mm;
        color: #64748b;
        font-size: 15px;
        font-weight: 400;
        line-height: 1.2;
        text-align: right;
      }
      .header-right strong {
        display: block;
        color: #64748b;
        font-size: 17px;
        font-weight: 700;
        line-height: 1.2;
      }
      .header-right p {
        margin: 7px 0 0;
        font-size: 15px;
        font-weight: 400;
        line-height: 1.2;
      }
      .body { 
        padding-top: 22px;
        flex: 1;
        font-size: 15px;
      }
      .body p {
        margin-bottom: 0;
        font-size: 15px;
        line-height: 1.55;
        white-space: pre-wrap;
      }
      .body p:first-child {
        margin-top: 0 !important;
      }
      .body.receipt { display: flex; flex-direction: column; }
      .receipt .intro { font-size: 15px; }
      .receipt .receipt-lines { font-size: 15px; line-height: 2; }
      .receipt .value { border-bottom: 1px dotted #475569; }
      .receipt .from { margin-top: 28px; font-size: 15px; line-height: 1.8; }
      .receipt .verify { margin-top: auto; padding-top: 120px; font-size: 15px; }
      .receipt .signature { width: 230px; margin-top: 34px; padding-top: 6px; border-top: 1px solid #334155; }
      .receipt .partyline { display: block; }

      .record-summary { padding: 18px 20px; border: 1px solid #cbd5e1; border-radius: 8px; background: #f8fafc; }
      .record-summary .eyebrow { margin: 0 0 4px; color: #64748b; font-size: 13px; }
      .record-summary .amount { margin: 0; font-size: 25px; font-weight: 700; line-height: 1.3; }
      .record-summary .flow { margin: 7px 0 0; color: #64748b; font-size: 14px; }
      .record-section-title { margin: 26px 0 10px; font-size: 16px; font-weight: 600; }
      .record-table { width: 100%; border-collapse: collapse; font-size: 15px; }
      .record-table th, .record-table td { padding: 10px 12px; border: 1px solid #cbd5e1; text-align: left; vertical-align: top; }
      .record-table th { width: 34%; background: #f8fafc; color: #64748b; font-weight: 500; }
      .sales-items-table { table-layout: auto; }
      .sales-items-table th:nth-child(1) { width: auto; }
      .sales-items-table th:nth-child(2), .sales-items-table th:nth-child(3), .sales-items-table th:nth-child(4) { width: 1%; white-space: nowrap; }
      .sales-items-table td:nth-child(2), .sales-items-table td:nth-child(3), .sales-items-table td:nth-child(4) { white-space: nowrap; text-align: right; }
      .totals-table { width: 48%; margin: 16px 0 0 auto; }
      .totals-table th, .totals-table td { text-align: right; }
      .totals-table th { width: auto; }

      .sales-document-heading { margin: 0 0 14px; font-size: 15px; font-weight: 400; line-height: 1.5; }
      .body .sales-document-heading { margin-bottom: 20px; }
      .billed-to { margin-bottom: 22px; line-height: 1.45; }
      .billed-to p { margin: 0; }
      .billed-to-label { font-weight: 700; }
      .billed-to .billed-customer { margin: 3px 0; font-weight: 400; }
      .billed-to .proforma-customer { margin-top: 0; margin-bottom: 0; }
      .sales-document-dates { display: flex; gap: 28px; margin-top: 12px; }
      .sales-document-dates p { margin: 0; }
      .proforma-due-date { margin-top: 0; line-height: 1.55; }
      .proforma-due-date p { margin: 0; font-weight: 400; }
      .sales-document-details p { margin: 0 0 3px; line-height: 1.2; }
      .sales-document-details .details-break { margin-top: 14px; }

      @media print {
        body { background: #fff; }
        .sheet { width: 100%; min-height: 269mm; margin: 0; padding: 0; box-shadow: none; }
      }
    </style>
  </head>
  <body>
    <article class="sheet">
      <header>
        <div class="brand">
          ${logo}
          <div>
            <h1 class="company">${escapeHtml(options.companyName ?? lines[0]?.text ?? 'Company')}</h1>
            <div class="company-info">${companyInfo}</div>
          </div>
        </div>
        ${options.customHeaderRight ? `<div class="header-right">${options.customHeaderRight}</div>` : ''}
      </header>
      <main class="body ${options.customBody ? 'receipt' : ''}">
        ${content}
      </main>
    </article>
  </body>
</html>`;
  const directory = await mkdtemp(path.join(tmpdir(), 'finance-document-'));
  const htmlPath = path.join(directory, 'document.html');
  const pdfPath = path.join(directory, 'document.pdf');
  await writeFile(htmlPath, html, 'utf8');
  try {
    const executables = process.env.CHROME_BIN
      ? [process.env.CHROME_BIN]
      : process.platform === 'darwin'
        ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'chromium']
        : process.platform === 'win32'
          ? ['chrome']
          : ['chromium', 'google-chrome', 'google-chrome-stable', 'chromium-browser'];
    let lastError: unknown;
    for (const executable of executables) {
      try {
        await runFile(executable, ['--headless', '--disable-gpu', '--no-sandbox', '--no-pdf-header-footer', `--print-to-pdf=${pdfPath}`, `file://${htmlPath}`], { timeout: 30000, maxBuffer: 1024 * 1024 });
        return new Uint8Array(await readFile(pdfPath));
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError ?? new Error('Chrome was not available for PDF rendering');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
