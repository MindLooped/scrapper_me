import * as cheerio from 'cheerio';
import { fetchPage, extractLinks, isExcluded, extractTitle } from './crawler.js';
import { detectCountry } from '../utils/countryDetector.js';
import { detectUniversityName } from '../utils/universityDetector.js';
import { getCountryDefaults } from '../utils/countryDefaults.js';
import type { UniversityContext, ProgramInfo } from '../types.js';
import { createEmptyContext } from '../types.js';

const GRAD_LISTING_PRIORITY = [
  'graduate studies', 'graduate programs', 'graduate program',
  'postgraduate', 'post-graduate',
  'graduate courses', 'graduate school',
  'masters programs', 'phd programs',
  'academic programs', 'programs of study',
];

const ADMISSION_SECTION_KEYWORDS = [
  /admission/i, /requirements?/i, /applicants?/i, /how.?to.?apply/i,
  /apply.?now/i, /entry.?requirements?/i,
  /english.*(?:proficiency|language|requirement)/i,
  /ielts|toefl|pte|duolingo|cambridge/i,
  /tuition|fee|fees|cost|funding|scholarship/i,
  /international.*(?:student|admission|requirement)/i,
  /academic.*calendar|sessional.*date/i,
];

export interface Phase1Result {
  context: UniversityContext;
  universityName: string;
  listingHtml: string;
  listingText: string;
  startHtml: string;
  startText: string;
}

function findBestListingPage(html: string, startUrl: string): string | null {
  const links = extractLinks(html, startUrl);
  for (const priority of GRAD_LISTING_PRIORITY) {
    for (const link of links) {
      const lowerUrl = link.url.toLowerCase();
      const lowerText = link.text.toLowerCase();
      if (lowerUrl.includes(priority.replace(/\s/g, '')) || lowerUrl.includes(priority.replace(/\s/g, '-')) || lowerText.includes(priority)) {
        if (!EXCLUDE_PATTERNS.some(p => p.test(lowerUrl))) return link.url;
      }
    }
  }
  return null;
}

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
];

function isDetailLink(text: string): boolean {
  const lower = text.toLowerCase();
  return lower.includes('for more details') || lower.includes('read more') ||
         lower.includes('check out this') || lower.includes('learn more') ||
         lower.includes('view program') || lower.includes('program details') ||
         lower.includes('more information');
}

/**
 * Extract structured program info from listing page HTML using cheerio.
 * Pairs program names (from card headings) with their detail page URLs.
 */
function extractProgramsFromListingHTML(html: string, baseUrl: string): ProgramInfo[] {
  const $ = cheerio.load(html);
  const programs: ProgramInfo[] = [];
  const seen = new Set<string>();
  const base = new URL(baseUrl);

  $('a').each((_, el) => {
    const linkText = $(el).text().trim().toLowerCase();
    const href = $(el).attr('href') || '';
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
    if (!isDetailLink(linkText)) return;

    let absUrl: string;
    try { absUrl = new URL(href, base.origin).href; } catch { return; }
    if (!absUrl.startsWith(base.origin) || seen.has(absUrl)) return;

    // Walk up to find the accordion panel: a → div.ca-link → div.accordion-item → div.js-accordion__panel
    // The program name is text content of the panel, NOT inside accordion-item
    let panel = $(el).parent(); // div.ca-link
    for (let i = 0; i < 4 && panel.length > 0; i++) {
      const cls = (panel.attr('class') || '').toLowerCase();
      if (cls.includes('accordion') || cls.includes('panel')) break;
      panel = panel.parent();
    }
    // If we stopped at accordion-item (not panel), go up to its parent (panel)
    const panelCls = (panel.attr('class') || '').toLowerCase();
    if (panelCls.includes('accordion') && !panelCls.includes('panel')) {
      const parentPanel = panel.parent();
      if (parentPanel.length && (parentPanel.attr('class') || '').toLowerCase().includes('panel')) {
        panel = parentPanel;
      }
    }
    if (!panel.length || ['body', 'html'].includes((panel[0]?.tagName || '').toLowerCase())) {
      panel = $(el).parent().parent(); // just go up 2 levels (accordion-item)
    }
    if (!panel.length || ['body', 'html'].includes((panel[0]?.tagName || '').toLowerCase())) return;

    // Extract program name from panel text (program name is text before accordion-item)
    let name = '';
    // Try: remove accordion-item from clone, get remaining text
    const panelClone = panel.clone();
    panelClone.find('div.accordion-item, div.ca-link, script, style, noscript').remove();
    name = panelClone.text().replace(/\s+/g, ' ').trim();
    // Clean up: remove common boilerplate
    name = name.replace(/^(About|Overview|Description|Program)\s*[-:]\s*/i, '').trim();
    
    // If name is too long or empty, try specific selectors
    if (!name || name.length < 3 || name.length > 200) {
      // Try heading elements
      panel.find('h2, h3, h4, h5').each((_, h) => {
        if (name) return;
        const t = $(h).text().trim();
        if (t.length > 5 && t.length < 200 && !/^graduate\s+programs?$/i.test(t) && !isDetailLink(t)) {
          name = t;
        }
      });
    }
    // Fallback: text search in accordion-item for program keywords
    if (!name || name.length < 3 || name.length > 200) {
      const cardText = $(el).parent().parent().text().trim();
      const m = cardText.match(/((?:Master|PhD|Doctor|Graduate|MSc|M\.Ed|PsyD)[^.]{5,120}?)(?:\.|;|$)/i);
      if (m) name = m[1].trim();
    }
    if (!name || name.length < 3 || name.length > 200) return;
    
    // Filter: name must start with a degree keyword
    const lower = name.toLowerCase().trim();
    const degreePrefix = /^(master|phd|doctor|graduate|micro.program|m\.sc|msc|m\.ed|m\.a|psy\.?d|postgraduate|certificate|diploma|master's|doctoral)/i;
    if (!degreePrefix.test(lower)) return;

    seen.add(absUrl);
    programs.push({ name: name.slice(0, 150), url: absUrl });
  });

  // Fallback: links whose text contains grad program keywords
  if (programs.length === 0) {
    const gradKws = ['master', 'phd', 'doctor', 'graduate', 'msc', 'psyd', 'm.sc', 'm.a', 'llm', 'mba',
      'postgraduate', 'post-graduate', 'certificate', 'diploma'];
    $('a[href]').each((_, el) => {
      const text = $(el).text().trim();
      const href = $(el).attr('href') || '';
      if (!href || href.startsWith('#') || text.length < 3) return;
      if (gradKws.some(kw => text.toLowerCase().includes(kw))) {
        let absUrl: string;
        try { absUrl = new URL(href, base.origin).href; } catch { return; }
        if (absUrl.startsWith(base.origin) && !seen.has(absUrl) && !isExcluded(absUrl)) {
          seen.add(absUrl);
          programs.push({ name: text.slice(0, 150), url: absUrl });
        }
      }
    });
  }

  return programs;
}

/**
 * Find university-wide information pages: fees, ELP, calendar, admissions
 */
function findContextPages(html: string, baseUrl: string): Record<string, string[]> {
  const links = extractLinks(html, baseUrl);
  const result: Record<string, string[]> = {
    fees: [],
    elp: [],
    calendar: [],
    admissions: [],
  };

  for (const link of links) {
    if (isExcluded(link.url)) continue;
    const combined = (link.url + ' ' + link.text).toLowerCase();

    if (/tuition|fee|fees|cost/.test(combined) && !/scholarship|award|bursary|funding/.test(combined)) {
      result.fees.push(link.url);
    }
    if (/english.*(?:proficiency|language|requirement)/.test(combined) ||
        /ielts|toefl|pte|duolingo|language.*requirement/.test(combined)) {
      result.elp.push(link.url);
    }
    if (/academic.*calendar|sessional.*date/.test(combined)) {
      result.calendar.push(link.url);
    }
    if (/admission.*requirement|graduate.*admission|how.*to.*apply.*grad/.test(combined)) {
      result.admissions.push(link.url);
    }
  }

  return result;
}

function extractIELTSFromText(text: string): string {
  const lower = text.toLowerCase();
  const idx = lower.indexOf('ielts');
  if (idx === -1) return '';
  const section = text.substring(Math.max(0, idx - 50), idx + 500);
  const m = section.match(/(\d+\.?\d*)/);
  return m ? m[1] : '';
}

function extractTOEFLFromText(text: string): string {
  const lower = text.toLowerCase();
  const idx = lower.indexOf('toefl');
  if (idx === -1) return '';
  const section = text.substring(Math.max(0, idx - 50), idx + 500);
  const m = section.match(/(\d{2,3})/);
  return m ? m[1] : '';
}

function extractPTEFromText(text: string): string {
  const lower = text.toLowerCase();
  const idx = lower.indexOf('pte');
  if (idx === -1) return '';
  const section = text.substring(Math.max(0, idx - 50), idx + 300);
  const m = section.match(/(\d{2,3})/);
  return m ? m[1] : '';
}

function extractDuolingoFromText(text: string): string {
  const lower = text.toLowerCase();
  const idx = lower.indexOf('duolingo');
  if (idx === -1) return '';
  const section = text.substring(Math.max(0, idx - 50), idx + 300);
  const m = section.match(/(\d{2,3})/);
  return m ? m[1] : '';
}

function extractTuitionFromText(text: string): string {
  const patterns = [
    /(?:international|graduate|postgraduate).{0,20}(?:tuition|fee).{0,20}(?:CAD\s*|CA\$|\$)?\s*(\d{1,2}(?:,\d{3})+(?:\.\d{2})?)/i,
    /(?:tuition|fee).{0,20}(?:international|graduate|postgraduate).{0,20}(?:CAD\s*|CA\$|\$)?\s*(\d{1,2}(?:,\d{3})+(?:\.\d{2})?)/i,
    /(?:per\s*year|annual|yearly).{0,20}(?:international|graduate).{0,20}(?:CAD\s*|CA\$|\$)?\s*(\d{1,2}(?:,\d{3})+(?:\.\d{2})?)/i,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) return '$' + m[1];
  }
  // Fallback: just find any large number near fee/tuition context
  const m = text.match(/(?:tuition|fee|cost)\s*(?:CAD\s*|CA\$|\$)?\s*(\d{1,2}(?:,\d{3})+(?:\.\d{2})?)/i);
  if (m) return '$' + m[1];
  return 'NA';
}

function extractAppFeeFromText(text: string): string {
  const m = text.match(/(?:application\s*fee|app\s*fee)[:\s]*(?:CAD\s*|CA\$|\$)?\s*(\d[\d,]+(?:\.\d{2})?)/i);
  return m ? '$' + m[1] : 'NA';
}

export async function runPhase1(startUrl: string): Promise<Phase1Result> {
  console.log('\n=== PHASE 1: University Research ===\n');

  // 1. Fetch start page
  console.log('📡 Fetching start page...');
  const startPage = await fetchPage(startUrl);
  if (!startPage) throw new Error('Failed to fetch start page');
  console.log('  ✅ Loaded\n');

  // 2. Detect country & university
  console.log('🌍 Detecting country...');
  const country = await detectCountry(startUrl, startPage.text);
  console.log(`  → ${country}\n`);

  const defaults = getCountryDefaults(country);

  console.log('🏛️  Detecting university...');
  const universityName = detectUniversityName(startPage.html, startUrl);
  console.log(`  → ${universityName}\n`);

  const context = createEmptyContext();
  context.country = country;
  context.currency = defaults.currency;
  context.creditSystem = defaults.creditSystem;
  context.calendarSystem = defaults.calendarSystem;

  // 3. Find graduate listing page
  console.log('🔍 Finding graduate program listing...');
  let listingUrl = findBestListingPage(startPage.html, startUrl);
  let listingHtml = startPage.html;
  let listingText = startPage.text;

  if (listingUrl) {
    console.log(`  → Found: ${listingUrl}\n`);
    console.log('📡 Fetching listing page...');
    const listingPage = await fetchPage(listingUrl);
    if (listingPage) {
      listingHtml = listingPage.html;
      listingText = listingPage.text;
      console.log('  ✅ Loaded\n');
    }
    context.gradAdmissionsUrl = listingUrl;
  } else {
    console.log('  → Using start page\n');
  }

  // 4. Extract program listings from the page
  console.log('📋 Extracting program listings...');
  const programs = extractProgramsFromListingHTML(listingHtml, listingUrl || startUrl);
  context.programs = programs;
  console.log(`  → Found ${programs.length} graduate programs\n`);

  // 5. Find context pages for fees, ELP, calendar
  console.log('🔎 Discovering information pages...');
  const contextPages = findContextPages(startPage.html, startUrl);

  // Fetch fees page
  let feesText = '';
  for (const url of contextPages.fees.slice(0, 2)) {
    const page = await fetchPage(url);
    if (page) {
      feesText += page.text + '\n';
      context.feesPageUrl = url;
      console.log(`  ✅ Fees: ${url.slice(0, 70)}`);
      break;
    }
  }

  // Fetch ELP page
  let elpText = '';
  for (const url of contextPages.elp.slice(0, 2)) {
    const page = await fetchPage(url);
    if (page) {
      elpText += page.text + '\n';
      context.elpPageUrl = url;
      console.log(`  ✅ ELP: ${url.slice(0, 70)}`);
      break;
    }
  }

  // Try to find fees/ELP from listing page too
  if (!context.feesPageUrl) {
    const listingPages = findContextPages(listingHtml, listingUrl || startUrl);
    for (const url of listingPages.fees.slice(0, 2)) {
      const page = await fetchPage(url);
      if (page) {
        feesText += page.text + '\n';
        context.feesPageUrl = url;
        console.log(`  ✅ Fees: ${url.slice(0, 70)}`);
        break;
      }
    }
  }
  if (!context.elpPageUrl) {
    const listingPages = findContextPages(listingHtml, listingUrl || startUrl);
    for (const url of listingPages.elp.slice(0, 2)) {
      const page = await fetchPage(url);
      if (page) {
        elpText += page.text + '\n';
        context.elpPageUrl = url;
        console.log(`  ✅ ELP: ${url.slice(0, 70)}`);
        break;
      }
    }
  }

  if (feesText) {
    context.internationalTuition = extractTuitionFromText(feesText);
    context.applicationFee = extractAppFeeFromText(feesText);
    context.feesPageText = feesText;
  }
  if (elpText) {
    const ieltsScore = extractIELTSFromText(elpText);
    const toeflScore = extractTOEFLFromText(elpText);
    const pteScore = extractPTEFromText(elpText);
    const duolingoScore = extractDuolingoFromText(elpText);
    if (ieltsScore) {
      context.elpMapping = {
        ielts6: { toefl: toeflScore, pte: pteScore, duolingo: duolingoScore, cambridge: '' },
        ielts65: { toefl: toeflScore, pte: pteScore, duolingo: duolingoScore, cambridge: '' },
        ielts7: { toefl: toeflScore, pte: pteScore, duolingo: duolingoScore, cambridge: '' },
      };
    }
    context.elpPageText = elpText;
  }

  console.log('');

  return { context, universityName, listingHtml, listingText, startHtml: startPage.html, startText: startPage.text };
}
