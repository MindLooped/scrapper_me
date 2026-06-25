import type { Page } from 'playwright';
import { Course, createEmptyCourse } from '../schema.js';

export async function extractCourseFromDetailPage(
  page: Page,
  universityName: string,
  url: string,
): Promise<Course> {
  const text = await page.locator('body').innerText();
  const title = await page.title();
  const c = extractCourseFromText(text, universityName, url, title);
  return c;
}

export function extractCourseFromText(
  text: string,
  universityName: string,
  url: string,
  pageTitle?: string,
): Course {
  const c = createEmptyCourse();
  c.universityName = universityName;
  c.courseURL = url;
  c.creationDate = new Date().toISOString().split('T')[0];
  c.status = 'Published';

  const lower = text.toLowerCase();
  const lines = text.split('\n').filter(l => l.trim().length > 0);

  if (pageTitle) {
    const cleaned = pageTitle
      .replace(/[|–\-—].*$/, '')
      .replace(universityName, '')
      .replace(/ubishops|bishops university/i, '')
      .trim();
    const isNonAcademic = /tour|visit|chat|profile|apply|application|faq|event|news|calendar/i.test(cleaned);
    c.courseName = isNonAcademic ? 'NA' : (cleaned || pageTitle.trim());
  } else {
    const skipPatterns = ['skip', 'menu', 'navigation', 'cookie', 'show convenient', 'accept'];
    const realLine = lines.find(l => {
      const trimmed = l.trim().toLowerCase();
      return trimmed.length > 10 && !skipPatterns.some(s => trimmed.startsWith(s));
    });
    c.courseName = realLine?.trim().slice(0, 200) || lines[0]?.trim().slice(0, 200) || 'NA';
  }

  c.intakeMonth = extractIntake(text);
  c.degreeLevel = extractDegreeLevel(text, lower, pageTitle);
  c.studyLevel = extractStudyLevel(text, lower, pageTitle);
  c.durationMonths = extractDuration(text);
  c.studyOption = findMatchingText(text, ['full-time', 'full time', 'part-time', 'part time', 'online', 'distance', 'thesis', 'course-based', 'taught', 'research', 'co-op', 'internship']);
  c.programType = findMatchingText(text, ['full time', 'full-time', 'part time', 'part-time', 'online', 'distance education', 'executive']);
  c.tuitionFeesPerYear = extractTuitionFees(text);
  c.totalTuitionFees = extractTotalTuition(text);
  c.appFees = extractAppFees(text);

  const ielts = extractIELTS(text);
  c.ieltsOverallSubscores = ielts.overall;
  c.ieltsReadingScore = ielts.reading;
  c.ieltsWritingScore = ielts.writing;
  c.ieltsListeningScore = ielts.listening;
  c.ieltsSpeakingScore = ielts.speaking;

  const toefl = extractTOEFL(text);
  c.toeflOverallSubscores = toefl.overall;
  c.toeflReadingScore = toefl.reading;
  c.toeflWritingScore = toefl.writing;
  c.toeflListeningScore = toefl.listening;
  c.toeflSpeakingScore = toefl.speaking;

  const pte = extractPTE(text);
  c.pteOverallSubscores = pte.overall;
  c.pteReadingScore = pte.reading;
  c.pteWritingScore = pte.writing;
  c.pteListeningScore = pte.listening;
  c.pteSpeakingScore = pte.speaking;

  const duo = extractDuolingo(text);
  c.duolingoOverallSubscores = duo.overall;
  c.duolingoComprehensionScore = duo.comprehension;
  c.duolingoLiteracyScore = duo.literacy;
  c.duolingoConversationScore = duo.conversation;
  c.duolingoProductionScore = duo.production;

  c.isWaiverProvided = extractBoolean(text, 'waiver', true);
  c.waiverInfo = findTextNear(text, ['waiver', 'english waiver', 'language waiver', 'waiver provided', 'waiver request'], 300);
  c.isMOIAccepted = extractBoolean(text, 'medium of instruction', true);
  c.shareListIfAny = findTextNear(text, ['share list', 'approved list', 'list of'], 200);

  c.greRequired = extractBoolean(text, 'gre', false);
  c.gmatRequired = extractBoolean(text, 'gmat', false);
  c.greGmatScores = findTextNear(text, ['gre score', 'gmat score', 'gre/gmat', 'gre or gmat', 'minimum gre', 'minimum gmat'], 300);

  c.twelfthScores = findTextNear(text, ['12th', 'class 12', '+2', 'higher secondary', 'a-levels', 'ib', 'high school', 'secondary school', 'ssc', 'hsc'], 200);
  c.minUGScore = findTextNear(text, ['undergraduate', 'bachelor', 'cgpa', 'gpa', 'percentage', 'first class', 'second class upper', 'minimum.*grade', 'minimum.*score', 'min.*cgpa', 'min.*gpa'], 300);

  c.fifteenYearsEducationAllowed = extractBoolean(text, '15 year', true);
  c.pgwp = extractBoolean(text, 'pgwp', true);
  c.backlogs = extractBacklogs(text);
  c.workExperienceRequired = extractBoolean(text, 'work experience', false);

  c.mainEntryRequirements = findTextNear(text, [
    'entry requirements', 'admission requirements', 'admission criteria',
    'eligibility', 'qualifications', 'prerequisites',
  ], 500);

  c.intakeStatus = extractIntakeStatus(text);
  c.referenceLinks = url;

  return c;
}

function extractIntake(text: string): string {
  const months = ['january','february','march','april','may','june','july','august','september','october','november','december'];
  const seasons = ['winter','spring','summer','fall','autumn'];

  const foundMonths = new Set<string>();
  const lower = text.toLowerCase();

  const intakePatterns = [
    /(?:intake|start|commencement|semester|term|session)(?:\s*:)?\s*((?:(?:january|february|march|april|may|june|july|august|september|october|november|december|winter|spring|summer|fall|autumn)[,\s]*(?:and|&|\/|-)*\s*)+)/i,
    /((?:(?:january|february|march|april|may|june|july|august|september|october|november|december|winter|spring|summer|fall|autumn)[,\s]*(?:and|&|\/|-)*\s*)+)\s*(?:intake|start|commencement|semester|term)/i,
  ];

  for (const p of intakePatterns) {
    const m = lower.match(p);
    if (m) {
      const found = m[1].match(/\b(january|february|march|april|may|june|july|august|september|october|november|december|winter|spring|summer|fall|autumn)\b/gi);
      if (found) found.forEach(f => foundMonths.add(f.charAt(0).toUpperCase() + f.slice(1).toLowerCase()));
      if (foundMonths.size > 0) return Array.from(foundMonths).join(',');
    }
  }

  for (const month of months) {
    if (lower.includes(month)) foundMonths.add(month.charAt(0).toUpperCase() + month.slice(1));
  }
  for (const season of seasons) {
    if (lower.includes(season)) foundMonths.add(season.charAt(0).toUpperCase() + season.slice(1));
  }

  if (foundMonths.size > 0) return Array.from(foundMonths).join(',');
  return 'NA';
}

const NON_ACADEMIC_TITLE_PATTERNS = [
  /tour|visit|chat|profile|apply|application|event|news|calendar|faq/i,
];

function extractDegreeLevel(text: string, lower: string, pageTitle?: string): string {
  if (pageTitle && NON_ACADEMIC_TITLE_PATTERNS.some(p => p.test(pageTitle))) return 'NA';
  if (/\b(phd|doctorate|doctoral|d\.phil|ph\.d|phd program)\b/i.test(text)) return 'PhD';
  if (/\b(master|masters|m\.sc|m\.a|m\.eng|mba|msc|master's|graduate program|postgraduate|post.?graduate|pg)\b/i.test(text)) {
    if (/\b(certificate|diploma)\b/i.test(text)) return 'Graduate Certificate/Diploma';
    return 'Masters';
  }
  if (/\b(bachelor|bachelors|b\.sc|b\.a|b\.eng|bachelor's|undergraduate|ug)\b/i.test(text)) return 'Bachelors';
  if (/\b(diploma|certificate)\b/i.test(text)) return 'Diploma/Certificate';
  return 'NA';
}

function extractStudyLevel(text: string, lower: string, pageTitle?: string): string {
  if (pageTitle && NON_ACADEMIC_TITLE_PATTERNS.some(p => p.test(pageTitle))) return 'NA';
  if (/\b(phd|doctorate|doctoral)\b/i.test(text)) return 'PhD';
  if (/\b(master|masters|postgraduate|post.?graduate|pg|graduate program)\b/i.test(text)) return 'PG';
  if (/\b(bachelor|bachelors|undergraduate|ug)\b/i.test(text)) return 'UG';
  if (/\b(diploma|certificate)\b/i.test(text)) return 'Diploma';
  return 'NA';
}

function extractDuration(text: string): string {
  const patterns = [
    /(\d+)\s*(?:-|\s*to\s*)\s*(\d+)\s*(?:year|yr|semester)/i,
    /(\d+)\s*(?:year|yr|semester|month)s?\s+(?:program|degree|course|study|duration|full.time)/i,
    /duration[:\s]*(\d+)\s*(?:year|month|semester)/i,
    /standard\s*duration[:\s]*(\d+)\s*(?:year|month|semester)/i,
    /(\d+)\s*semesters?\s+(?:program|course|study|long)/i,
    /(\d+)\s*(?:years?|yrs?)\s*(?:of\s*)?(?:study|program|course|full.time)/i,
  ];

  for (const p of patterns) {
    const m = text.match(p);
    if (m) {
      const num = parseInt(m[1]);
      // Guard against matching years (2024+) or absurd numbers
      if (num > 20) continue;
      if (m[2]) {
        const num2 = parseInt(m[2]);
        if (num2 > 20) continue;
        if (m[0].toLowerCase().includes('semester')) return `${num * 6}-${num2 * 6}`;
        return `${num * 12}-${num2 * 12}`;
      }
      const context = m[0].toLowerCase();
      if (context.includes('semester')) return `${num * 6}`;
      if (context.includes('month')) return `${num}`;
      if (num <= 4) return `${num * 12}`;
      return `${num * 12}`;
    }
  }

  return 'NA';
}

function extractTuitionFees(text: string): string {
  const patterns = [
    /(?:tuition|fee|cost|semester|yearly|annual|per\s*year)(?:\s*fee)?[:\s]*(CAD\s*|CA\$|\$|€|£)?\s*(\d{1,2}(?:,\d{3})+(?:\.\d{2})?|\d{4,7}(?:\.\d{2})?)/i,
    /(?:international\s+)?(?:tuition|fee)[:\s]*(CAD\s*|CA\$|\$|€|£)?\s*(\d{1,2}(?:,\d{3})+(?:\.\d{2})?|\d{4,7}(?:\.\d{2})?)/i,
    /(CAD\s*|CA\$|\$|€|£)?\s*(\d{1,2}(?:,\d{3})+(?:\.\d{2})?|\d{4,7}(?:\.\d{2})?)\s*(?:per|\/)\s*(?:year|semester|annum|session|academic\s*year)/i,
  ];

  for (const p of patterns) {
    const m = text.match(p);
    if (m) {
      const currency = m[1] || '';
      const amount = m[2] || m[1] || '';
      const result = `${currency}${amount}`.replace(/CA\$/, 'CAD ').trim();
      if (result) return result;
    }
  }

  return 'NA';
}

function extractTotalTuition(text: string): string {
  const patterns = [
    /(?:total\s*(?:fee|tuition|cost)|overall\s*(?:fee|cost)|program\s*fee|course\s*fee)[:\s]*(CAD\s*|CA\$|\$|€|£)?\s*(\d[\d,]+(?:\.\d{2})?)/i,
    /(CAD\s*|CA\$|\$|€|£)?\s*(\d[\d,]+(?:\.\d{2})?)\s*(?:total)/i,
  ];

  for (const p of patterns) {
    const m = text.match(p);
    if (m) {
      const result = `${m[1] || ''}${m[2] || ''}`.replace(/CA\$/, 'CAD ').trim();
      if (result) return result;
    }
  }

  return 'NA';
}

function extractAppFees(text: string): string {
  const patterns = [
    /(?:application\s*fee|app\s*fee|processing\s*fee|administration\s*fee|admission\s*fee)[:\s]*(CAD\s*|CA\$|\$|€|£)?\s*(\d[\d,]+(?:\.\d{2})?)/i,
    /(?:non.refundable\s*fee|apply\s*fee)[:\s]*(CAD\s*|CA\$|\$|€|£)?\s*(\d[\d,]+(?:\.\d{2})?)/i,
    /fee[:\s]*(\d[\d,]+)/i,
  ];

  for (const p of patterns) {
    const m = text.match(p);
    if (m) {
      const r = `${m[1] || ''}${m[2] || m[1] || ''}`.trim();
      if (r) return r;
    }
  }

  return 'NA';
}

function extractIELTS(text: string): Record<string, string> {
  const result = { overall: 'NA', reading: 'NA', writing: 'NA', listening: 'NA', speaking: 'NA' };
  const lower = text.toLowerCase();

  const ieltsSection = getSection(text, 'ielts', 1000);
  if (!ieltsSection) return result;

  const sectionLower = ieltsSection.toLowerCase();

  const overallMatch = sectionLower.match(/(?:overall|minimum|score|ielts)\s*(?:score|band|requirement|required)?[:\s]*(\d+\.?\d*)/i);
  if (overallMatch) result.overall = overallMatch[1];

  if (!overallMatch) {
    const simpleMatch = lower.match(/ielts\s*(?:overall)?\s*(?:score|band)?[:\s]*(\d+\.?\d*)/i);
    if (simpleMatch) result.overall = simpleMatch[1];
  }

  const subPatterns: [keyof typeof result, RegExp][] = [
    ['reading', /(?:reading|read|r)\s*(?:score|band|requirement|minimum)?[:\s]*(\d+\.?\d*)/i],
    ['writing', /(?:writing|write|w)\s*(?:score|band|requirement|minimum)?[:\s]*(\d+\.?\d*)/i],
    ['listening', /(?:listening|listen|l)\s*(?:score|band|requirement|minimum)?[:\s]*(\d+\.?\d*)/i],
    ['speaking', /(?:speaking|speak|s)\s*(?:score|band|requirement|minimum)?[:\s]*(\d+\.?\d*)/i],
  ];

  for (const [key, pattern] of subPatterns) {
    const m = ieltsSection.match(pattern);
    if (m) result[key] = m[1];
  }

  const bandMatch = ieltsSection.match(/no\s*(?:band|score)\s*(?:below|less\s*than)\s*(\d+\.?\d*)/i);
  if (bandMatch) {
    result.reading = `min ${bandMatch[1]}`;
    result.writing = `min ${bandMatch[1]}`;
    result.listening = `min ${bandMatch[1]}`;
    result.speaking = `min ${bandMatch[1]}`;
  }

  const eachMatch = ieltsSection.match(/(?:each|every)\s*(?:band|score)?[:\s]*(\d+\.?\d*)/i);
  if (eachMatch && (result.overall !== 'NA' || result.reading === 'NA')) {
    result.reading = eachMatch[1];
    result.writing = eachMatch[1];
    result.listening = eachMatch[1];
    result.speaking = eachMatch[1];
  }

  return result;
}

function extractTOEFL(text: string): Record<string, string> {
  const result = { overall: 'NA', reading: 'NA', writing: 'NA', listening: 'NA', speaking: 'NA' };
  const lower = text.toLowerCase();

  const toeflSection = getSection(text, 'toefl', 1000);
  if (!toeflSection) return result;

  const overallMatch = toeflSection.match(/(?:overall|minimum|score|toefl)\s*(?:score|ibt|requirement|required)?[:\s]*(\d{2,3})/i);
  if (overallMatch) result.overall = overallMatch[1];

  const subPatterns: [keyof typeof result, RegExp][] = [
    ['reading', /(?:reading|read|r)\s*(?:score)?[:\s]*(\d{2,3})/i],
    ['writing', /(?:writing|write|w)\s*(?:score)?[:\s]*(\d{2,3})/i],
    ['listening', /(?:listening|listen|l)\s*(?:score)?[:\s]*(\d{2,3})/i],
    ['speaking', /(?:speaking|speak|s)\s*(?:score)?[:\s]*(\d{2,3})/i],
  ];

  for (const [key, pattern] of subPatterns) {
    const m = toeflSection.match(pattern);
    if (m) result[key] = m[1];
  }

  return result;
}

function extractPTE(text: string): Record<string, string> {
  const result = { overall: 'NA', reading: 'NA', writing: 'NA', listening: 'NA', speaking: 'NA' };
  const lower = text.toLowerCase();

  const pteSection = getSection(text, 'pte', 800);
  if (!pteSection) return result;

  const overallMatch = pteSection.match(/(?:overall|minimum|score|pte)\s*(?:score|requirement|required)?[:\s]*(\d{2,3})/i);
  if (overallMatch) result.overall = overallMatch[1];

  const subPatterns: [keyof typeof result, RegExp][] = [
    ['reading', /(?:reading|read|r)\s*(?:score)?[:\s]*(\d{2,3})/i],
    ['writing', /(?:writing|write|w)\s*(?:score)?[:\s]*(\d{2,3})/i],
    ['listening', /(?:listening|listen|l)\s*(?:score)?[:\s]*(\d{2,3})/i],
    ['speaking', /(?:speaking|speak|s)\s*(?:score)?[:\s]*(\d{2,3})/i],
  ];

  for (const [key, pattern] of subPatterns) {
    const m = pteSection.match(pattern);
    if (m) result[key] = m[1];
  }

  return result;
}

function extractDuolingo(text: string): Record<string, string> {
  const result = {
    overall: 'NA', comprehension: 'NA',
    literacy: 'NA', conversation: 'NA', production: 'NA',
  };
  const lower = text.toLowerCase();

  const duolingoSection = getSection(text, 'duolingo', 800);
  if (!duolingoSection) return result;

  const overallMatch = duolingoSection.match(/(?:overall|minimum|score|duolingo)\s*(?:score|english\s*test)?[:\s]*(\d{2,3})/i);
  if (overallMatch) result.overall = overallMatch[1];

  const subPatterns: [keyof typeof result, RegExp][] = [
    ['comprehension', /(?:comprehension|comp)\s*(?:score)?[:\s]*(\d{2,3})/i],
    ['literacy', /(?:literacy|liter)\s*(?:score)?[:\s]*(\d{2,3})/i],
    ['conversation', /(?:conversation|conv)\s*(?:score)?[:\s]*(\d{2,3})/i],
    ['production', /(?:production|prod)\s*(?:score)?[:\s]*(\d{2,3})/i],
  ];

  for (const [key, pattern] of subPatterns) {
    const m = duolingoSection.match(pattern);
    if (m) result[key] = m[1];
  }

  return result;
}

function getSection(text: string, keyword: string, windowChars: number): string | null {
  const lower = text.toLowerCase();
  const idx = lower.indexOf(keyword);
  if (idx === -1) return null;

  const start = Math.max(0, idx - 100);
  const end = Math.min(text.length, idx + windowChars);
  return text.substring(start, end);
}

function extractBoolean(text: string, keyword: string, defaultYes: boolean): string {
  const lower = text.toLowerCase();
  const idx = lower.indexOf(keyword);
  if (idx === -1) return 'NA';

  const before = text.substring(Math.max(0, idx - 200), idx + keyword.length + 200).toLowerCase();

  const noSignals = /\b(?:not\s+required|not\s+mandatory|not\s+accepted|not\s+needed|is\s+not|isn't|does\s+not|doesn't|no\s+|optional|not\s+offer|not\s+available)\b/;
  const yesSignals = /\b(?:required|mandatory|needed|accepted|is\s+required|must|is\s+accepted|is\s+offered|is\s+available)\b/;

  if (noSignals.test(before)) return 'NO';
  if (yesSignals.test(before)) return 'YES';

  if (defaultYes) {
    const strongNo = /\b(?:not\s+offer|non\s+applicable|n\/a)\b/;
    return strongNo.test(before) ? 'NO' : 'YES';
  }

  return 'NA';
}

const NAV_SIGNALS = /skip|menu|navigation|cookie|footer|header|sidebar|search|banner|^home$|sitemap/i;

function findTextNear(text: string, keywords: string[], windowSize: number): string {
  const lower = text.toLowerCase();
  for (const kw of keywords) {
    const parts = kw.split('.*');
    if (parts.length > 1) {
      const re = new RegExp(parts[0] + '.{0,50}' + parts[1], 'i');
      const m = text.match(re);
      if (m) {
        const idx = m.index || 0;
        const start = Math.max(0, idx - 30);
        const end = Math.min(text.length, idx + windowSize);
        const result = text.substring(start, end).replace(/\s+/g, ' ').trim();
        if (result.length < 500 && !NAV_SIGNALS.test(result)) return result;
      }
    } else {
      const idx = lower.indexOf(kw.toLowerCase());
      if (idx > -1) {
        const start = Math.max(0, idx - 30);
        const end = Math.min(text.length, idx + windowSize);
        const result = text.substring(start, end).replace(/\s+/g, ' ').trim();
        if (result.length < 500 && !NAV_SIGNALS.test(result)) return result;
      }
    }
  }
  return 'NA';
}

function findMatchingText(text: string, keywords: string[]): string {
  const lower = text.toLowerCase();
  for (const kw of keywords) {
    const idx = lower.indexOf(kw);
    if (idx > -1) {
      const start = Math.max(0, idx - 30);
      const end = Math.min(text.length, idx + 100);
      return text.substring(start, end).replace(/\s+/g, ' ').trim();
    }
  }
  return 'NA';
}

function extractBacklogs(text: string): string {
  const lower = text.toLowerCase();
  const patterns = [
    /backlogs?[:\s]*(?:allowed|accepted)?:?\s*(?:\b(yes|no|not\s*allowed)\b|(\d+))/i,
    /(?:maximum|max)\s*backlogs?[:\s]*(\d+)/i,
    /(\d+)\s*backlog/i,
    /(?:no\s+of|number\s+of)\s*backlogs?[:\s]*(\d+)/i,
  ];

  for (const p of patterns) {
    const m = text.match(p);
    if (m) {
      if (m[1] && /yes|no/i.test(m[1])) return m[1].toUpperCase();
      return m[2] || m[1] || m[0];
    }
  }

  if (/\bbacklog/i.test(text)) {
    const before = text.substring(Math.max(0, lower.indexOf('backlog') - 100), lower.indexOf('backlog') + 100).toLowerCase();
    const nums = before.match(/\b(\d+)\b/);
    if (nums) return nums[1];
    if (/\b(no|zero|none|0)\b/.test(before)) return '0';
    if (/\b(yes|allowed|accepted)\b/.test(before)) return 'YES';
  }

  return 'NA';
}

function extractIntakeStatus(text: string): string {
  const lower = text.toLowerCase();
  const patterns = [
    /(fall|spring|summer|winter|autumn)\s*\(.*?\)\s*-\s*(open|closed|yet\s*to\s*open|yet\s*to\s*be\s*announced)/i,
    /(fall|spring|summer|winter|autumn)\s*(?:intake|semester|term)\s*(?:is\s*)?(open|closed|yet\s*to\s*open)/i,
    /(january|september|october|april|may)\s*20\d{2}[^)]*?(?:open|closed)/gi,
  ];

  for (const p of patterns) {
    const m = text.match(p);
    if (m) return m[0].trim();
  }

  const results: string[] = [];
  const seasonMonths = ['january','february','march','april','may','june','july','august','september','october','november','december'];
  for (const month of ['winter','spring','summer','fall','autumn']) {
    const idx = lower.indexOf(month);
    if (idx === -1) continue;
    const beforeText = text.substring(Math.max(0, idx - 60), idx).toLowerCase();
    const afterText = text.substring(idx, idx + 80).toLowerCase();
    const hasIntakeContext = /intake|admission|semester|term|session|start|apply/.test(beforeText + afterText);
    if (!hasIntakeContext) continue;
    const yearMatch = afterText.match(/(\d{4})/);
    const statusMatch = afterText.match(/\b(open|closed)\b/i);
    results.push(`${month.charAt(0).toUpperCase() + month.slice(1)}${yearMatch ? '(' + yearMatch[1] + ')' : ''} - ${statusMatch ? statusMatch[1] : 'Yet to Open'}`);
  }
  for (const month of seasonMonths) {
    if (lower.includes(month) && !results.some(r => r.toLowerCase().includes(month))) {
      const idx = lower.indexOf(month);
      if (idx === -1) continue;
      const beforeText = text.substring(Math.max(0, idx - 60), idx).toLowerCase();
      const afterText = text.substring(idx, idx + 80).toLowerCase();
      const hasIntakeContext = /intake|admission|semester|term|session|start|apply/.test(beforeText + afterText);
      if (!hasIntakeContext) continue;
      const year = afterText.match(/(\d{4})/);
      const status = afterText.match(/\b(open|closed)\b/i);
      results.push(`${month.charAt(0).toUpperCase() + month.slice(1)}${year ? '(' + year + ')' : ''} - ${status ? status[1] : ''}`);
    }
  }

  return results.length > 0 ? results.join('; ') : 'NA';
}

export function findAdmissionLinks(html: string, baseUrl: string): string[] {
  const links: string[] = [];
  const keywords = [
    'admission', 'requirements', 'apply', 'how to apply',
    'international', 'international students', 'fees', 'tuition',
    'language requirements', 'english', 'english proficiency',
    'entry requirements', 'graduate admissions', 'graduate studies',
    'prospective students', 'future students',
  ];

  const hrefPattern = /<a[^>]*href\s*=\s*["']([^"']*)["'][^>]*>([^<]*)<\/a>/gi;
  let match: RegExpExecArray | null;

  while ((match = hrefPattern.exec(html)) !== null) {
    const href = match[1];
    const linkText = match[2].toLowerCase();

    if (href.startsWith('#') || href.startsWith('javascript:') || href.startsWith('tel:') || href.startsWith('mailto:')) continue;

    const isRelevant = keywords.some(kw => linkText.includes(kw));
    if (!isRelevant) continue;

    try {
      const base = new URL(baseUrl);
      const absolute = new URL(href, base.origin).href;
      if (absolute.startsWith(base.origin) && !links.includes(absolute)) {
        links.push(absolute);
      }
    } catch {
      // skip invalid
    }
  }

  return links.slice(0, 5);
}
