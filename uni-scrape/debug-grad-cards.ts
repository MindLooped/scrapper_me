import { PlaywrightCrawler } from 'crawlee';

const url = 'https://www.ubishops.ca/academic-programs/graduate-studies/';

const crawler = new PlaywrightCrawler({
  maxRequestsPerCrawl: 1,
  headless: true,
  requestHandler: async ({ page }) => {
    const cards = await page.evaluate(() => {
      // Find "For more details" links - these point to program pages
      const detailLinks = Array.from(document.querySelectorAll('a')).filter(
        a => a.textContent?.trim().toLowerCase().includes('for more details') ||
             a.textContent?.trim().toLowerCase().includes('read more') ||
             a.textContent?.trim().toLowerCase().includes('check out this')
      );
      
      return detailLinks.map(a => {
        // Walk up to find the card container
        let card = a.parentElement;
        for (let i = 0; i < 5 && card; i++) {
          if (card.tagName === 'DIV' || card.tagName === 'SECTION' || card.tagName === 'ARTICLE') break;
          card = card.parentElement;
        }
        
        // Extract all text from the card
        const cardText = card ? card.textContent?.trim() || '' : '';
        const cardClass = card ? card.className?.slice(0, 80) : '';
        
        // Find the program name - look for heading-like elements or bold text before the link
        let programName = '';
        if (card) {
          // Try h2, h3, h4, strong elements
          const headings = card.querySelectorAll('h2, h3, h4, strong, .card-title, [class*="title"], [class*="heading"]');
          headings.forEach(h => {
            const t = h.textContent?.trim() || '';
            if (t && t.length > 3 && t.length < 150) {
              programName = t;
            }
          });
          
          // If no heading found, try first significant text block
          if (!programName) {
            const textNodes = Array.from(card.querySelectorAll('p, div, span'))
              .filter(el => {
                const t = el.textContent?.trim() || '';
                return t.length > 10 && t.length < 200 && !t.includes('For more details');
              });
            if (textNodes.length > 0) programName = textNodes[0].textContent?.trim() || '';
          }
        }
        
        return {
          programName: programName.slice(0, 100),
          url: (a as HTMLAnchorElement).href?.slice(0, 150) || '',
          cardClass: cardClass,
          cardTextLength: cardText.length,
          linkText: a.textContent?.trim()?.slice(0, 50) || ''
        };
      });
    });
    
    console.log('=== Program cards found ===');
    cards.forEach((c, i) => {
      console.log(`\n[${i+1}] Name: "${c.programName}"`);
      console.log(`    URL: ${c.url}`);
      console.log(`    Link: "${c.linkText}"`);
      console.log(`    Card: ${c.cardClass}`);
    });
    
    // Also try the direct parent approach - look for div.ca-link + sibling
    console.log('\n\n=== Trying sibling-based extraction ===');
    const siblingResult = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('a')).filter(
        a => a.textContent?.trim().toLowerCase().includes('for more details') ||
             a.textContent?.trim().toLowerCase().includes('read more') ||
             a.textContent?.trim().toLowerCase().includes('check out this')
      );
      
      return links.map(a => {
        const parent = a.parentElement;
        if (!parent) return null;
        const grandparent = parent.parentElement;
        
        // Get all text content from grandparent excluding the link text
        const gpText = grandparent?.textContent?.trim() || '';
        const cleaned = gpText.replace(a.textContent?.trim() || '', '').trim();
        
        // Get first line/paragraph before the link
        const children = Array.from(grandparent?.children || []);
        const prevSiblings = Array.from(parent.parentElement?.children || [])
          .filter(el => el !== parent);
        const prevTexts = prevSiblings.map(el => el.textContent?.trim() || '').filter(t => t);
        
        return {
          fullText: cleaned.slice(0, 200),
          prevSiblings: prevTexts.slice(0, 5),
          parentTag: parent.tagName,
          parentClass: parent.className?.slice(0, 60) || '',
          gpTag: grandparent?.tagName || '',
          gpClass: grandparent?.className?.slice(0, 60) || '',
          url: (a as HTMLAnchorElement).href?.slice(0, 150) || ''
        };
      }).filter(Boolean);
    });
    
    siblingResult.forEach((r, i) => {
      console.log(`\n[${i+1}]`);
      console.log(`    FullText: "${r.fullText.slice(0, 120)}"`);
      console.log(`    PrevSibs: ${JSON.stringify(r.prevSiblings.slice(0, 3))}`);
      console.log(`    URL: ${r.url}`);
    });
  }
});

await crawler.run([url]);
