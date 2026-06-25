import { PlaywrightCrawler } from 'crawlee';

const url = 'https://www.ubishops.ca/academic-programs/graduate-studies/';

const crawler = new PlaywrightCrawler({
  maxRequestsPerCrawl: 1,
  headless: true,
  requestHandler: async ({ page }) => {
    // Dump the structure of program cards
    const result = await page.evaluate(() => {
      // Find all program cards by looking for sections with links containing grad program keywords
      const cards = document.querySelectorAll('a[href*="masters"], a[href*="doctor"], a[href*="msc"], a[href*="phd"], a[href*="psyd"], a[href*="graduate"], a[href*="program"]');
      const links = Array.from(cards).map(a => ({
        text: a.textContent?.trim()?.slice(0, 80) || '',
        href: (a as HTMLAnchorElement).href?.slice(0, 120) || '',
        parentTag: a.parentElement?.tagName || '',
        parentClass: a.parentElement?.className?.slice(0, 60) || '',
        grandParentClass: a.parentElement?.parentElement?.className?.slice(0, 60) || ''
      }));
      return links;
    });
    
    console.log('=== Links containing program keywords ===');
    result.forEach(r => console.log(`  "${r.text}" | ${r.href} | parent:${r.parentTag}.${r.parentClass}`));

    // Also get the page title and main headings
    const headingInfo = await page.evaluate(() => {
      const h2s = Array.from(document.querySelectorAll('h2')).map(h => ({
        text: h.textContent?.trim()?.slice(0, 80) || '',
        id: h.id || '',
        nextLink: h.nextElementSibling?.querySelector('a')?.getAttribute('href')?.slice(0, 100) || ''
      }));
      const h3s = Array.from(document.querySelectorAll('h3')).map(h => ({
        text: h.textContent?.trim()?.slice(0, 80) || '',
        id: h.id || '',
        nextLink: h.nextElementSibling?.querySelector('a')?.getAttribute('href')?.slice(0, 100) || ''
      }));
      return { title: document.title, h2s, h3s };
    });
    
    console.log(`\n=== Page title: "${headingInfo.title}" ===`);
    headingInfo.h2s.forEach(h => console.log(`  H2: "${h.text}" id="${h.id}" nextLink="${h.nextLink}"`));
    headingInfo.h3s.forEach(h => console.log(`  H3: "${h.text}" id="${h.id}" nextLink="${h.nextLink}"`));
  }
});

await crawler.run([url]);
