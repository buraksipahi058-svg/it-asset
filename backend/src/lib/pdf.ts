import puppeteer, { type Browser } from 'puppeteer';
import { env } from '../config/env';
import { logger } from './logger';

let browserPromise: Promise<Browser> | null = null;

/** Tek bir Chromium örneği paylaşılır; her istekte yeni tarayıcı açılmaz. */
function getBrowser(): Promise<Browser> {
  if (!browserPromise) {
    const args = env.PDF_NO_SANDBOX ? ['--no-sandbox', '--disable-setuid-sandbox'] : [];
    browserPromise = puppeteer.launch({ headless: true, args }).then((b) => {
      b.on('disconnected', () => {
        browserPromise = null;
      });
      return b;
    });
    browserPromise.catch((err) => {
      logger.error({ err }, 'Chromium başlatılamadı');
      browserPromise = null;
    });
  }
  return browserPromise;
}

/**
 * HTML'den PDF üretir. Güvenlik: JavaScript kapalı, hiçbir ağ isteğine izin yok
 * (yalnızca data: URI). Şablona giren tüm veriler escapeHtml'den geçmelidir.
 */
export async function htmlToPdf(html: string): Promise<Buffer> {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      if (req.url().startsWith('data:')) void req.continue();
      else void req.abort();
    });
    await page.setContent(html, { waitUntil: 'load' });
    const pdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '15mm', right: '15mm', bottom: '15mm', left: '15mm' },
    });
    return Buffer.from(pdf);
  } finally {
    await page.close().catch(() => {});
  }
}

export async function closePdfBrowser() {
  if (browserPromise) {
    const b = await browserPromise.catch(() => null);
    browserPromise = null;
    await b?.close().catch(() => {});
  }
}

/** Tüm PDF şablonlarının ortak stili */
export const pdfBaseStyle = `
  @page { size: A4; }
  * { box-sizing: border-box; }
  body { font-family: 'DejaVu Sans', Arial, sans-serif; color: #222; font-size: 12px; line-height: 1.45; margin: 0; }
  h1 { text-align: center; font-size: 18px; letter-spacing: .5px; margin: 8px 0 18px; }
  .meta { display: flex; justify-content: space-between; font-size: 11px; color: #555; border-bottom: 2px solid #333; padding-bottom: 6px; margin-bottom: 14px; }
  .section { font-weight: bold; background: #eee; padding: 4px 8px; margin-top: 16px; border-left: 4px solid #333; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  td, th { padding: 6px 8px; border: 1px solid #ccc; text-align: left; vertical-align: top; }
  th { background: #f5f5f5; }
  .label { font-weight: bold; width: 32%; background: #fafafa; }
  .text { margin-top: 18px; text-align: justify; }
  .note { margin-top: 10px; font-style: italic; color: #666; font-size: 11px; }
  .sigs { margin-top: 48px; display: flex; justify-content: space-between; }
  .sig { width: 45%; text-align: center; }
  .sig-line { border-top: 1px solid #000; margin-top: 50px; padding-top: 4px; font-weight: bold; }
`;
