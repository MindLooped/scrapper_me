import { PlaywrightCrawler } from 'crawlee';

const url = 'https://www.ubishops.ca/academic-programs/graduate-studies/';

const crawler = new PlaywrightCrawler({
  maxConcurrency: 1, maxRequestRetries: 0,
  navigationTimeoutSecs: 30, requestHandlerTimeoutSecs: 60,
  requestHandler: async ({ page }) => {
    // Extract all "For more details" links with surrounding HTML
    const cardHtml = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('a')).filter(
        a => a.textContent?.trim().toLowerCase().includes('for more details') ||
             a.textContent?.trim().toLowerCase().includes('read more')
      );
      return links.slice(0, 4).map(a => {
        // Get up to 3 levels of parents
        const p1 = a.parentElement;
        const p2 = p1?.parentElement;
        const p3 = p2?.parentElement;
        return {
          href: (a as HTMLAnchorElement).href,
          p1: { tag: p1?.tagName || '', cls: p1?.className?.slice(0, 80) || '' },
          p2: { tag: p2?.tagName || '', cls: p2?.className?.slice(0, 80) || '' },
          p3: { tag: p3?.tagName || '', cls: p3?.className?.slice(0, 80) || '' },
          // Get the text before "For more details" within p3
          p3Headings: p3 ? Array.from(p3.querySelectorAll('h2,h3,h4,strong,.card-title,[class*="title"],[class*="heading"]')).map(h => h.textContent?.trim()).filter(Boolean) : [],
          p3TextBefore: p3 ? p3.textContent?.replace(a.textContent || '', '').trim().slice(0, 200) : ''
        };
      });
    });
    
    cardHtml.forEach((c, i) => {
      console.log(`\n=== Card ${i+1} ===`);
      console.log(`  URL: ${c.href.slice(0, 100)}`);
      console.log(`  p1: <${c.p1.tag} class="${c.p1.cls}">`);
      console.log(`  p2: <${c.p2.tag} class="${c.p2.cls}">`);
      console.log(`  p3: <${c.p3.tag} class="${c.p3.cls}">`);
      console.log(`  Headings in p3: ${JSON.stringify(c.p3Headings)}`);
      console.log(`  Text before: "${c.p3TextBefore.slice(0, 100)}"`);
    });
  }
});

await crawler.run([url]);
