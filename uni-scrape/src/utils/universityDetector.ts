import * as cheerio from 'cheerio';

const KNOWN_UNIVERSITIES: Record<string, string> = {
  'TUM': 'Technical University of Munich',
  'LMU': 'Ludwig Maximilian University of Munich',
  'RWTH': 'RWTH Aachen University',
  'KIT': 'Karlsruhe Institute of Technology',
  'FU Berlin': 'Free University of Berlin',
  'TU Berlin': 'Technical University of Berlin',
  'HU Berlin': 'Humboldt University of Berlin',
  'UofT': 'University of Toronto',
  'UBC': 'University of British Columbia',
  'McGill': 'McGill University',
  'UCL': 'University College London',
  'Imperial': 'Imperial College London',
  'KCL': "King's College London",
  'LSE': 'London School of Economics',
  'Edinburgh': 'University of Edinburgh',
  'Manchester': 'University of Manchester',
  'UniMelb': 'University of Melbourne',
  'UNSW': 'University of New South Wales',
  'USyd': 'University of Sydney',
  'ANU': 'Australian National University',
  'NUS': 'National University of Singapore',
  'NTU': 'Nanyang Technological University',
  'HKU': 'University of Hong Kong',
  'Bishop': "Bishop's University",
  'ubishops': "Bishop's University",
};

function normalizeName(name: string): string {
  return name
    .replace(/[|–—\-:]/, '')
    .replace(/\s+/g, ' ')
    .replace(/university/gi, 'university')
    .trim();
}

export function detectUniversityName(html: string, url: string): string {
  const $ = cheerio.load(html);

  const ogSiteName = $('meta[property="og:site_name"]').attr('content');
  if (ogSiteName) {
    const checked = checkKnown(ogSiteName);
    if (checked) return checked;
  }

  const ogTitle = $('meta[property="og:title"]').attr('content');
  if (ogTitle) {
    const checked = checkKnown(ogTitle);
    if (checked) return checked;
  }

  const title = $('title').first().text();
  if (title) {
    const checked = checkKnown(title);
    if (checked) return checked;
  }

  const logoAlt = $('img[alt*="university" i], img[alt*="logo" i]').first().attr('alt');
  if (logoAlt) {
    const checked = checkKnown(logoAlt);
    if (checked) return checked;
  }

  const h1 = $('h1').first().text();
  if (h1) {
    const checked = checkKnown(h1);
    if (checked) return checked;
  }

  const urlBased = extractFromURL(url);
  if (urlBased) return urlBased;

  return ogSiteName || ogTitle || title || 'Unknown University';
}

function checkKnown(text: string): string | null {
  const lower = text.toLowerCase();
  for (const [key, name] of Object.entries(KNOWN_UNIVERSITIES)) {
    if (lower.includes(key.toLowerCase())) return name;
  }
  return null;
}

const DOMAIN_MAP: Record<string, string> = {
  'ubishops': "Bishop's University",
  'tum': 'Technical University of Munich',
  'lmu': 'Ludwig Maximilian University of Munich',
  'ox': 'University of Oxford',
  'cam': 'University of Cambridge',
  'imperial': 'Imperial College London',
};

function extractFromURL(url: string): string | null {
  try {
    const hostname = new URL(url).hostname.replace('www.', '');
    const domain = hostname.split('.')[0].toLowerCase();

    if (DOMAIN_MAP[domain]) return DOMAIN_MAP[domain];

    const name = domain.replace(/-/g, ' ').trim();
    if (name && name.length > 3) {
      return name.charAt(0).toUpperCase() + name.slice(1) + (name.includes('uni') ? 'ersity' : ' University');
    }
  } catch {
    return null;
  }
  return null;
}
