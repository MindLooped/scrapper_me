import { fetchPage, fetchPageSimple, extractLinks, isExcluded, extractTitle } from './crawler.js';
import { extractCourseFromText } from '../utils/extractionEngine.js';
import { getCountryDefaults } from '../utils/countryDefaults.js';
import type { Course } from '../schema.js';
import { createEmptyCourse } from '../schema.js';
import type { UniversityContext } from '../types.js';

const ADMISSION_KEYWORDS = [
  /admission.*requirement|requirement.*admission/i,
  /applicants?/i,
  /how.?to.?apply/i,
  /english.*(?:proficiency|language|requirement)/i,
  /ielts|toefl|pte|duolingo|cambridge/i,
  /tuition|fee|cost/i,
  /international.*(?:student|admission|requirement)/i,
];

/**
 * Format course name: "MSc in Computer Science" or "PhD in Physics"
 */
function formatCourseName(rawName: string, url: string, pageText: string): string {
  let name = rawName.replace(/[|–\-—].*$/, '').trim();
  if (!name || name.length < 3) return rawName;

  // Detect degree level from name
  const lower = name.toLowerCase();
  const hasIn = /\bin\b/i.test(name);

  // Extract degree abbreviation
  let degree = '';
  if (/\bphd\b/i.test(lower) || /doctor of philosophy/i.test(lower)) degree = 'PhD';
  else if (/\bmsc\b/i.test(lower) || /master of science/i.test(lower)) degree = 'MSc';
  else if (/\bm\.a\b/i.test(lower) || /master of arts/i.test(lower)) degree = 'MA';
  else if (/\bm\.ed\b/i.test(lower) || /master of education/i.test(lower)) degree = 'M.Ed';
  else if (/\bmeng\b/i.test(lower) || /master of engineering/i.test(lower)) degree = 'MEng';
  else if (/\bmba\b/i.test(lower) || /master of business/i.test(lower)) degree = 'MBA';
  else if (/\bllm\b/i.test(lower)) degree = 'LLM';
  else if (/\bmed\b/i.test(lower) && !/\bm\.ed\b/i.test(lower)) degree = 'M.Ed';
  else if (/\bma\b/i.test(lower)) degree = 'MA';
  else if (/\bms\b/i.test(lower)) degree = 'MS';
  else if (/\bgraduate certificate\b/i.test(lower)) degree = 'Graduate Certificate';
  else if (/\bgraduate diploma\b/i.test(lower)) degree = 'Graduate Diploma';

  if (!degree) return name;

  // If already formatted like "MSc in Computer Science", return as-is
  if (hasIn && degree && name.toLowerCase().startsWith(degree.toLowerCase())) return name;

  // Extract subject: remove degree prefixes, "in", university name, etc.
  let subject = name
    .replace(new RegExp(degree.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '')
    .replace(/\bin\b/i, '')
    .replace(/[()]/g, '')
    .replace(/ubishops|bishops university|bishop's university/i, '')
    .replace(/[–\-—]/, '')
    .trim();

  // Also try from URL if subject is empty
  if (!subject || subject.length < 3) {
    try {
      const path = new URL(url).pathname;
      const segments = path.split('/').filter(Boolean);
      for (let i = segments.length - 1; i >= 0; i--) {
        const seg = segments[i].replace(/[-_]/g, ' ');
        if (seg.length > 3 && !/(masters?|degree|program|graduate|phd|msc|psyd)/i.test(seg)) {
          // Capitalize
          subject = seg.replace(/\b\w/g, c => c.toUpperCase());
          break;
        }
      }
    } catch {}
  }

  if (subject && subject.length > 2) {
    // Clean up extra spaces and format
    subject = subject.replace(/\s+/g, ' ').trim();
    // Capitalize first letter of each word
    subject = subject.replace(/\b\w/g, c => c.toUpperCase());
    // But keep prepositions lowercase
    subject = subject.replace(/\b(In|Of|The|And|Or|For|With)\b/g, c => c.toLowerCase());
    // Capitalize first word
    subject = subject.charAt(0).toUpperCase() + subject.slice(1);

    if (degree === 'Graduate Certificate') return `${degree} in ${subject}`;
    if (degree === 'Graduate Diploma') return `${degree} in ${subject}`;
    return `${degree} in ${subject}`;
  }

  return name;
}

/**
 * Find admission/requirements links from a page's HTML
 */
function findAdmissionLinks(html: string, baseUrl: string, programUrl: string): string[] {
  const links = extractLinks(html, baseUrl);
  const scored: { url: string; score: number }[] = [];

  for (const link of links) {
    if (isExcluded(link.url)) continue;
    const combined = (link.url + ' ' + link.text).toLowerCase();
    if (!ADMISSION_KEYWORDS.some(p => p.test(combined))) continue;

    // Skip footer/nav links (short text, generic)
    const text = link.text.trim().toLowerCase();
    if (text.length < 5 || text.startsWith('skip') || text.startsWith('menu') ||
        text.includes('legal') || text.includes('privacy') || text.includes('cookies') ||
        text.includes('accessibility')) continue;

    // Score: higher = more relevant
    let score = 1;
    // Shares path segment with program URL
    try {
      const programPath = new URL(programUrl).pathname;
      const linkPath = new URL(link.url).pathname;
      const programSegs = programPath.split('/').filter(Boolean);
      const linkSegs = linkPath.split('/').filter(Boolean);
      const common = programSegs.filter(s => linkSegs.includes(s)).length;
      if (common > 0) score += common * 2;
      // Admission-specific path segment
      if (linkPath.includes('admission') || linkPath.includes('applicant')) score += 3;
      // ELP-specific
      if (linkPath.includes('english') || linkPath.includes('ielts') || linkPath.includes('toefl')) score += 3;
    } catch {}

    if (text.includes('admission') || text.includes('requirement')) score += 1;
    // If text mentions our program name/area
    const progName = textToName(programUrl);
    if (progName && linkPathIncludes(progName, baseUrl, link.url)) score += 2;

    scored.push({ url: link.url, score });
  }

  // Sort by score descending, return top unique URLs
  scored.sort((a, b) => b.score - a.score);
  // Filter out duplicates
  const found: string[] = [];
  const topScore = scored.length > 0 ? scored[0].score : 0;
  // Only include links with score at least 60% of top score, min 3
  const minScore = Math.max(3, Math.ceil(topScore * 0.6));
  for (const s of scored) {
    if (s.score >= minScore && !found.includes(s.url)) found.push(s.url);
  }
  // If we got nothing reasonable, take top 2 by score
  if (found.length === 0 && scored.length > 0) {
    for (const s of scored.slice(0, 2)) {
      found.push(s.url);
    }
  }
  return found;
}

function textToName(url: string): string {
  try {
    const path = new URL(url).pathname;
    const segs = path.split('/').filter(Boolean);
    return segs.filter(s => s.length > 3 && !/^(admission|applicant|requirement|program|degree)s?$/i.test(s)).join(' ');
  } catch { return ''; }
}

function linkPathIncludes(keyword: string, baseUrl: string, linkUrl: string): boolean {
  try {
    const linkPath = new URL(linkUrl).pathname;
    const kw = keyword.replace(/\s+/g, '-').toLowerCase();
    return linkPath.includes(kw);
  } catch { return false; }
}

/**
 * Merge Tier 2 (admission page) data into course.
 * Only fills fields that are still 'NA'.
 */
function mergeTier2(course: Course, tier2Text: string, sourceUrl: string): number {
  if (!tier2Text) return 0;
  // Extract from tier2 text using extraction engine
  const tier2Course = extractCourseFromText(tier2Text, course.universityName, sourceUrl);
  let filled = 0;
  const fields = Object.keys(course) as (keyof Course)[];
  for (const field of fields) {
    if (course[field] === 'NA' && tier2Course[field] !== 'NA') {
      (course as any)[field] = tier2Course[field];
      filled++;
    }
  }
  return filled;
}

/**
 * Merge Tier 3 (Phase 1 context - university-wide data) into course.
 * Only fills fields that are still 'NA'.
 */
function mergeTier3(course: Course, context: UniversityContext): number {
  let filled = 0;

  // Tuition from fees page
  if (course.tuitionFeesPerYear === 'NA' && context.internationalTuition !== 'NA') {
    course.tuitionFeesPerYear = context.internationalTuition;
    filled++;
  }

  // Application fee
  if (course.appFees === 'NA' && context.applicationFee !== 'NA') {
    course.appFees = context.applicationFee;
    filled++;
  }

  // ELP data from central ELP page
  if (context.elpPageText) {
    const elpCourse = extractCourseFromText(context.elpPageText, course.universityName, context.elpPageUrl);
    const fields = Object.keys(course) as (keyof Course)[];
    for (const field of fields) {
      if (course[field] === 'NA' && elpCourse[field] !== 'NA') {
        // Only fill ELP-related fields from Tier 3
        if (field.startsWith('ielts') || field.startsWith('toefl') || field.startsWith('pte') || 
            field.startsWith('duolingo') || field === 'isWaiverProvided' || field === 'waiverInfo' ||
            field === 'isMOIAccepted') {
          (course as any)[field] = elpCourse[field];
          filled++;
        }
      }
    }
  }

  return filled;
}

export interface Phase2Result {
  courses: Course[];
  summary: {
    total: number;
    tier1Filled: number;
    tier2Filled: number;
    tier3Filled: number;
  };
}

export async function runPhase2(
  context: UniversityContext,
  universityName: string,
  listingHtml: string,
  listingText: string,
): Promise<Phase2Result> {
  console.log('\n=== PHASE 2: Per-Course Extraction ===\n');

  const courses: Course[] = [];
  let totalTier1 = 0;
  let totalTier2 = 0;
  let totalTier3 = 0;

  const programs = context.programs;

  for (let i = 0; i < programs.length; i++) {
    const program = programs[i];
    console.log(`[${i + 1}/${programs.length}] ${program.name.slice(0, 60)}`);

    // --- TIER 1: Navigate program page ---
    process.stdout.write('  Tier 1 (program page)... ');
    const page = await fetchPage(program.url);
    if (!page) {
      console.log('❌');
      continue;
    }

    const title = extractTitle(page.html);
    let courseName = program.name;
    // Only format if the Phase 1 name doesn't look like a good program name
    const nameLower = courseName.toLowerCase();
    const hasGoodPrefix = /^(master|phd|doctor|graduate|micro.program|msc|m\.\w{2,3})/i.test(nameLower);
    const hasInOrOf = /\b(in|of)\b/i.test(courseName);
    if (!hasGoodPrefix || !hasInOrOf) {
      courseName = formatCourseName(title || program.name, program.url, page.text);
    }

    const course = extractCourseFromText(page.text, universityName, program.url, courseName);
    course.courseName = courseName;
    course.courseURL = program.url;
    course.universityName = universityName;
    course.programType = 'Full-time';
    totalTier1++;

    // Calculate total tuition if we got per-year fees and duration
    if (course.tuitionFeesPerYear !== 'NA' && course.durationMonths !== 'NA') {
      const feeMatch = course.tuitionFeesPerYear.match(/(\d[\d,]+(?:\.\d{2})?)/);
      const durationMatch = course.durationMonths.match(/(\d+)/);
      if (feeMatch && durationMatch) {
        const fee = parseFloat(feeMatch[1].replace(/,/g, ''));
        const months = parseInt(durationMatch[1]);
        const total = fee * (months / 12);
        course.totalTuitionFees = course.tuitionFeesPerYear.replace(/(\d[\d,]+(?:\.\d{2})?)/, 
          total.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }));
      }
    }

    console.log('✅');

    // --- TIER 2: Find and fetch admission/requirements pages ---
    const admissionUrls = findAdmissionLinks(page.html, program.url, program.url);
    let tier2Filled = 0;

    if (admissionUrls.length > 0) {
      process.stdout.write(`  Tier 2 (${admissionUrls.length} admission page(s))... `);
      for (const adUrl of admissionUrls.slice(0, 3)) {
        const adPage = await fetchPageSimple(adUrl) || await fetchPage(adUrl);
        if (adPage) {
          tier2Filled += mergeTier2(course, adPage.text, adUrl);
        }
      }
      totalTier2 += tier2Filled;
      console.log(`✅ +${tier2Filled} fields`);
    }

    // --- TIER 3: Apply Phase 1 context (university-wide defaults) ---
    const tier3Filled = mergeTier3(course, context);
    if (tier3Filled > 0) {
      totalTier3 += tier3Filled;
      console.log(`  Tier 3 (context): +${tier3Filled} fields`);
    }

    // Add reference links
    if (context.feesPageUrl) {
      course.referenceLinks = (course.referenceLinks === 'NA' ? '' : course.referenceLinks + '\n') +
        'Fees source: ' + context.feesPageUrl;
    }
    if (context.elpPageUrl) {
      course.referenceLinks += '\nELP source: ' + context.elpPageUrl;
    }

    courses.push(course);
    console.log('');
  }

  console.log(`✅ Extracted ${courses.length} programs\n`);

  return {
    courses,
    summary: {
      total: courses.length,
      tier1Filled: totalTier1,
      tier2Filled: totalTier2,
      tier3Filled: totalTier3,
    },
  };
}
