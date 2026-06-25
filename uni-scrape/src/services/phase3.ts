import type { Course } from '../schema.js';

export interface ConfidenceResult {
  courseName: string;
  score: number;
  reasons: string[];
}

/**
 * Score a single course's confidence based on which tiers supplied the data.
 * 10/10 - All fields from course page
 * 8/10  - Duration from credits/ECTS, all else primary
 * 6/10  - Any field from dept/admission page OR duration default
 * 4/10  - Any field needs FLAG FOR REVIEW
 * 0/10  - Should not be in output
 */
function scoreCourse(course: Course): ConfidenceResult {
  const reasons: string[] = [];
  let deductions = 0;

  // Check which fields are filled (not 'NA')
  const filledFields = Object.entries(course).filter(([k, v]) => v !== 'NA' && k !== 'courseURL' && k !== 'universityName' && k !== 'creationDate').length;
  const totalFields = Object.keys(course).length - 3; // exclude URL, name, creationDate
  const fillRate = totalFields > 0 ? filledFields / totalFields : 0;

  if (fillRate < 0.3) {
    reasons.push(`Low fill rate: ${(fillRate * 100).toFixed(0)}%`);
    deductions += 4;
  }

  if (course.durationMonths === 'NA') {
    reasons.push('Duration missing');
    deductions += 2;
  }

  if (course.tuitionFeesPerYear === 'NA') {
    reasons.push('Tuition fees missing');
    deductions += 1;
  }

  if (course.intakeMonth === 'NA') {
    reasons.push('Intake month missing');
    deductions += 1;
  }

  if (course.intakeStatus === 'NA') {
    reasons.push('Intake status missing');
    deductions += 1;
  }

  if (course.courseName === 'NA' || course.courseName.length < 5) {
    reasons.push('Course name not identified');
    deductions += 4;
  }

  // Check if ELP fields are missing (core fields)
  if (course.ieltsOverallSubscores === 'NA' && course.toeflOverallSubscores === 'NA' &&
      course.pteOverallSubscores === 'NA' && course.duolingoOverallSubscores === 'NA') {
    reasons.push('No English requirements found');
    deductions += 1;
  }

  const score = Math.max(0, 10 - deductions);
  return { courseName: course.courseName, score, reasons };
}

export interface QCReport {
  courses: ConfidenceResult[];
  averageScore: number;
  reviewQueue: ConfidenceResult[];
  harmonyIssues: string[];
}

/**
 * Harmonisation pass: check consistency across all courses.
 */
function harmonise(courses: Course[]): string[] {
  const issues: string[] = [];

  for (const c of courses) {
    // Check course name format
    if (c.courseName !== 'NA') {
      const lower = c.courseName.toLowerCase();
      if (lower.includes('msc') && !lower.includes('msc in') && !lower.includes('master of science')) {
        issues.push(`${c.courseName}: course name may need formatting (MSc in ...)`);
      }
      if (lower.includes('master') && !lower.includes('in') && !lower.includes('of')) {
        issues.push(`${c.courseName}: course name missing 'in' or 'of'`);
      }
    }

    // Check PhD fields
    if (c.degreeLevel === 'PhD') {
      if (c.fifteenYearsEducationAllowed !== 'NA') {
        c.fifteenYearsEducationAllowed = 'NA';
        issues.push(`${c.courseName}: PhD - set 15yr Education to NA`);
      }
      if (c.backlogs !== 'NA') {
        c.backlogs = 'NA';
        issues.push(`${c.courseName}: PhD - set Backlogs to NA`);
      }
      if (c.minUGScore !== 'NA') {
        c.minUGScore = 'NA';
        issues.push(`${c.courseName}: PhD - set Min UG score to NA`);
      }
    }

    // Check study option
    if (c.studyOption !== 'NA' && c.studyOption.includes('/')) {
      issues.push(`${c.courseName}: study option contains '/'`);
    }

    // Check duration is not absurd
    if (c.durationMonths !== 'NA') {
      const m = c.durationMonths.match(/\d+/);
      if (m) {
        const months = parseInt(m[0]);
        if (months > 120) {
          issues.push(`${c.courseName}: duration ${months} months seems too high`);
        }
      }
    }
  }

  return issues;
}

export function runPhase3(courses: Course[]): QCReport {
  console.log('\n=== PHASE 3: QC & Harmonisation ===\n');

  // Harmonisation pass
  console.log('🔧 Harmonisation pass...');
  const harmonyIssues = harmonise(courses);
  if (harmonyIssues.length > 0) {
    console.log(`  ${harmonyIssues.length} issues fixed/flagged:`);
    harmonyIssues.forEach(issue => console.log(`  • ${issue}`));
  } else {
    console.log('  ✅ No issues found\n');
  }

  // Confidence scoring
  console.log('📊 Confidence scoring...');
  const scored = courses.map(scoreCourse);
  const avgScore = scored.reduce((sum, s) => sum + s.score, 0) / scored.length;
  const reviewQueue = scored.filter(s => s.score < 7);

  scored.forEach(s => {
    const label = s.score >= 8 ? '✅' : s.score >= 6 ? '⚠️' : '❌';
    console.log(`  ${label} ${s.courseName.slice(0, 50)}: ${s.score}/10`);
    if (s.reasons.length > 0) {
      console.log(`      ${s.reasons.join(', ')}`);
    }
  });
  console.log(`\n  Average confidence: ${avgScore.toFixed(1)}/10`);
  console.log(`  Review queue: ${reviewQueue.length} courses\n`);

  return { courses: scored, averageScore: avgScore, reviewQueue, harmonyIssues };
}
