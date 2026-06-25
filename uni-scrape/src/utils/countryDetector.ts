import { parse } from 'tldts';

const COUNTRY_SIGNALS: Record<string, string[]> = {
  'Germany': ['DAAD', 'studienkolleg', 'hochschule', 'fachhochschule', 'semesterbeitrag', 'deutschland', 'german'],
  'United Kingdom': ['UCAS', 'UKVI', 'SELT', 'Tier 4', 'Student Route', 'british', 'uk university'],
  'Canada': ['IRCC', 'CIC', 'study permit', 'canadian', 'DLI', 'post-graduation work permit'],
  'Australia': ['CRICOS', 'Australian', 'student visa', 'ATAR', 'OSHC'],
  'USA': ['I-20', 'F-1 visa', 'SEVIS', 'US university', 'GPA', 'GRE', 'GMAT'],
  'New Zealand': ['NZQA', 'New Zealand', 'student visa nz'],
  'Ireland': ['HEA', 'IRC', 'Irish university', 'GNIB'],
  'Netherlands': ['NUFFIC', 'studielink', 'universiteit', 'hbo', 'wo', 'dutch'],
  'France': ['Campus France', 'Etudes en France', 'grande ecole', 'french university'],
  'Sweden': ['universityadmissions.se', 'Swedish', 'Högskola'],
  'Denmark': ['ST1', 'ST2', 'Danish', 'Danmarks'],
  'Finland': ['Studyinfo.fi', 'Finnish', 'Helsinki'],
  'Norway': ['Samordna opptak', 'Norwegian', 'NMBU'],
  'Italy': ['Universitaly', 'Italian university', 'Politecnico'],
  'Spain': ['Universidad', 'Spanish university'],
  'Switzerland': ['Swissuniversities', 'ETH', 'EPFL'],
  'Japan': ['MEXT', 'Japanese university', 'Daigaku', '東京', 'Student Guide'],
  'Singapore': ['MOE Singapore', 'Singapore university', 'NUS', 'NTU'],
  'Malaysia': ['MOHE', 'Malaysian university', 'MQA'],
  'India': ['UGC', 'AICTE', 'Indian university', 'NIRF'],
};

const TLD_COUNTRY_MAP: Record<string, string> = {
  'de': 'Germany',
  'ac.uk': 'United Kingdom',
  'uk': 'United Kingdom',
  'ca': 'Canada',
  'com.au': 'Australia',
  'edu.au': 'Australia',
  'au': 'Australia',
  'edu': 'USA',
  'nz': 'New Zealand',
  'ac.nz': 'New Zealand',
  'ie': 'Ireland',
  'nl': 'Netherlands',
  'fr': 'France',
  'se': 'Sweden',
  'dk': 'Denmark',
  'fi': 'Finland',
  'no': 'Norway',
  'it': 'Italy',
  'es': 'Spain',
  'ch': 'Switzerland',
  'jp': 'Japan',
  'sg': 'Singapore',
  'my': 'Malaysia',
  'in': 'India',
  'ac.in': 'India',
  'ac.jp': 'Japan',
};

export function detectCountryFromTLD(url: string): string | null {
  const parsed = parse(url);
  const hostname = parsed.hostname?.toLowerCase() || '';

  const subdomain = parsed.subdomain || '';
  const domain = parsed.domain || '';
  const tld = hostname.split('.').slice(-2).join('.');

  if (tld.endsWith('.ac.uk')) return 'United Kingdom';
  if (tld.endsWith('.edu.au')) return 'Australia';
  if (tld.endsWith('.ac.nz')) return 'New Zealand';
  if (tld.endsWith('.ac.in')) return 'India';
  if (tld.endsWith('.ac.jp')) return 'Japan';
  if (tld.endsWith('.ac.kr')) return 'South Korea';
  if (tld.endsWith('.ac.th')) return 'Thailand';

  for (const [suffix, country] of Object.entries(TLD_COUNTRY_MAP)) {
    if (hostname.endsWith(`.${suffix}`) || hostname === suffix) {
      return country;
    }
  }

  return null;
}

export function detectCountryFromContent(text: string): string[] {
  const lower = text.toLowerCase();
  const matches: string[] = [];

  for (const [country, signals] of Object.entries(COUNTRY_SIGNALS)) {
    const count = signals.filter(s => lower.includes(s.toLowerCase())).length;
    if (count >= 2) {
      matches.push(country);
    }
  }

  matches.sort((a, b) => {
    const aCount = COUNTRY_SIGNALS[a].filter(s => lower.includes(s.toLowerCase())).length;
    const bCount = COUNTRY_SIGNALS[b].filter(s => lower.includes(s.toLowerCase())).length;
    return bCount - aCount;
  });

  return matches;
}

export async function detectCountry(url: string, pageText: string): Promise<string> {
  const fromTLD = detectCountryFromTLD(url);
  if (fromTLD) return fromTLD;

  const fromContent = detectCountryFromContent(pageText);
  if (fromContent.length > 0) return fromContent[0];

  return 'Unknown';
}
