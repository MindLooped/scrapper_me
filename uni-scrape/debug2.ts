import * as cheerio from 'cheerio';
import { PlaywrightCrawler } from 'crawlee';

async function main() {
  let html = '';
  const c = new PlaywrightCrawler({ maxConcurrency: 1, maxRequestRetries: 0 });
  c.router.addDefaultHandler(async ({ page }) => {
    await page.waitForLoadState('load').catch(() => {});
    html = await page.content();
  });
  await c.run(['https://www.ubishops.ca/academic-programs/graduate-studies/']);

  const $ = cheerio.load(html);
  const base = 'https://www.ubishops.ca';

  const GRAD_PROGRAM_KEYWORDS = [
    'master of', 'master in', 'master of science', 'master of arts',
    'master of education', 'master of engineering', 'master of business',
    'phd in', 'doctor of', 'doctorate', 'doctor of philosophy',
    'msc', 'm.sc', 'm.a', 'm.a.', 'm.eng', 'mba', 'llm',
    'psyd', 'edd', 'dphil',
    "master's", 'masters',
    'graduate certificate', 'graduate diploma',
    'postgraduate certificate', 'postgraduate diploma',
  ];

  $('a[href]').each((_, el) => {
    const href = $(el).attr('href') || '';
    const text = $(el).text().trim();
    if (!href || href.startsWith('#') || href.startsWith('javascript:') || href.startsWith('tel:') || href.startsWith('mailto:') || text.length < 3) return;

    try {
      const abs = new URL(href, base).href;
      const lowerUrl = abs.toLowerCase();
      const lowerText = text.toLowerCase();

      // Check if this looks like a grad program link
      let depth = 0;
      try { depth = new URL(abs).pathname.split('/').filter(Boolean).length; } catch {}
      if (depth < 3) return;

      const path = lowerUrl.replace(/https?:\/\/[^\/]+/, '');
      const hasPathSignal = /masters?|phd|doctor|graduate|program|msc|psyd|m\.sc|m\.a/i.test(path);
      const hasTextSignal = GRAD_PROGRAM_KEYWORDS.some(kw => lowerText.includes(kw.toLowerCase()));
      const hasUrlKeyword = GRAD_PROGRAM_KEYWORDS.some(kw => lowerUrl.includes(kw.replace(/[^a-z0-9]/g, '').toLowerCase()));
      const specificSubpath = /\/masters?-degree|\/msc\b|\/phd\b|\/doctor|\/programs?\/|\/graduate-|\/postgraduate|\/courses?-programs\//i.test(path);

      if (hasPathSignal && depth >= 3) {
        console.log(`MATCH: d=${depth} path=${!!hasPathSignal} text=${!!hasTextSignal} urlkw=${!!hasUrlKeyword} sub=${!!specificSubpath}`);
        console.log(`  URL: ${abs.slice(0, 100)}`);
        console.log(`  Text: "${text.slice(0, 60)}"`);
      }
    } catch {}
  });
}
main();
