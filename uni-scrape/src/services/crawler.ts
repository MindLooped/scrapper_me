import { PlaywrightCrawler } from 'crawlee';
import * as cheerio from 'cheerio';

const EXCLUDE_PATTERNS = [
  /facebook/i, /instagram/i, /twitter/i, /x\.com/i, /linkedin/i, /youtube/i,
  /tiktok/i, /snapchat/i, /pinterest/i,
  /news/, /announcement/, /events?\/?$/, /calendar/, /campus.?tour/i, /visit/i,
  /chat/i, /profile/i, /application/, /how.?to.?apply/i,
  /category\//, /tag\//, /\?s=/,
  /\.(jpg|jpeg|png|gif|pdf|doc|docx)$/i,
  /\/wp-content\//, /\/wp-json\//,
  /\/page\/\d+\/?$/, /\/author\//, /\?print/,
  /alumni/i, /\bgive\b/i, /library/i, /athletics/i,
  /sitemap/i,
  /student.?life/i, /campus.?life/i, /about/i, /contact/i,
  /president/i, /board/i, /governance/i, /career/i, /employment/i,
  /safety/i, /equity/i, /diversity/i, /inclusion/i,
  /accessibility/i, /privacy/i, /terms/i,
];

export { EXCLUDE_PATTERNS };

let busy = false;

export async function fetchPage(url: string): Promise<{ html: string; text: string } | null> {
  while (busy) await new Promise(r => setTimeout(r, 100));
  busy = true;
  try {
    const c = new PlaywrightCrawler({
      maxConcurrency: 1, maxRequestRetries: 1,
      navigationTimeoutSecs: 30, requestHandlerTimeoutSecs: 60,
    });
    let result: { html: string; text: string } | null = null;
    c.router.addDefaultHandler(async ({ request, page }) => {
      try {
        await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => page.waitForTimeout(3000));
        result = { html: await page.content(), text: await page.locator('body').innerText() };
      } catch {
        result = null;
      }
    });
    await c.run([url]);
    return result;
  } catch { return null; }
  finally { busy = false; }
}

/**
 * Lightweight http-only page fetch for simple pages (admission, fees, etc.)
 */
export async function fetchPageSimple(url: string): Promise<{ html: string; text: string } | null> {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(15000),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; UniScrape/1.0)' },
    });
    if (!response.ok) return null;
    const html = await response.text();
    const $ = cheerio.load(html);
    $('script, style, noscript, iframe, svg').remove();
    const text = $('body').text().replace(/\s+/g, ' ').trim();
    return { html, text };
  } catch { return null; }
}

export function extractLinks(html: string, baseUrl: string): Array<{ url: string; text: string }> {
  const $ = cheerio.load(html);
  const links: Array<{ url: string; text: string }> = [];
  const base = new URL(baseUrl);
  $('a[href]').each((_, el) => {
    const href = $(el).attr('href') || '';
    const text = $(el).text().trim();
    if (href.startsWith('#') || href.startsWith('javascript:') || href.startsWith('tel:') || href.startsWith('mailto:')) return;
    try {
      const abs = new URL(href, base.origin).href;
      if (abs.startsWith(base.origin)) links.push({ url: abs, text });
    } catch {}
  });
  return links;
}

export function extractLinksFromText(html: string, baseUrl: string): string[] {
  const $ = cheerio.load(html);
  const links: string[] = [];
  const base = new URL(baseUrl);
  $('a[href]').each((_, el) => {
    const href = $(el).attr('href') || '';
    if (href.startsWith('#') || href.startsWith('javascript:') || href.startsWith('tel:') || href.startsWith('mailto:')) return;
    try {
      const abs = new URL(href, base.origin).href;
      if (abs.startsWith(base.origin) && !links.includes(abs)) links.push(abs);
    } catch {}
  });
  return links;
}

export function isExcluded(url: string, text?: string): boolean {
  if (EXCLUDE_PATTERNS.some(p => p.test(url.toLowerCase()))) return true;
  if (text && EXCLUDE_PATTERNS.some(p => p.test(text.toLowerCase()))) return true;
  return false;
}

export function extractTitle(html: string): string {
  const match = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  return match ? match[1].trim() : '';
}
