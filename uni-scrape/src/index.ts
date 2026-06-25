import { runPhase1 } from './services/phase1.js';
import { runPhase2 } from './services/phase2.js';
import { runPhase3 } from './services/phase3.js';
import { writeToExcel } from './utils/export.js';

function printBanner() {
  console.log(`
╔═══════════════════════════════════════════╗
║        UniScrape Agent v2.0              ║
║  3-Phase University Course Extractor      ║
╚═══════════════════════════════════════════╝
  `);
}

function getUrlFromArgs(): string | null {
  const urlIndex = process.argv.indexOf('--url');
  if (urlIndex !== -1 && process.argv[urlIndex + 1]) return process.argv[urlIndex + 1];
  const direct = process.argv[2];
  if (direct && !direct.startsWith('--')) return direct;
  return null;
}

async function readUrlFromStdin(): Promise<string> {
  return new Promise((resolve) => {
    process.stdout.write('\n🌐 Enter university URL: ');
    process.stdin.once('data', (data) => resolve(data.toString().trim()));
  });
}

async function main() {
  printBanner();

  let url = getUrlFromArgs();
  if (!url) url = await readUrlFromStdin();
  if (!url) { console.error('❌ No URL provided.'); process.exit(1); }

  console.log(`\n🔍 Processing: ${url}\n`);

  // ── PHASE 1: University Research ──
  const { context, universityName, listingHtml, listingText } = await runPhase1(url);

  if (context.programs.length === 0) {
    console.log('⚠ No programs found. Extracting from available text...');
    const { extractCourseFromText } = await import('./utils/extractionEngine.js');
    const course = extractCourseFromText(listingText, universityName, context.gradAdmissionsUrl || url);
    const filename = await writeToExcel([course], context.country);
    console.log(`\n✅ Done! File: ${filename}`);
    process.exit(0);
  }

  // ── PHASE 2: Per-Course Extraction ──
  const { courses } = await runPhase2(context, universityName, listingHtml, listingText);

  // ── PHASE 3: QC & Harmonisation ──
  runPhase3(courses);

  // ── Export ──
  console.log('📄 Exporting to Excel...');
  const filename = await writeToExcel(courses, universityName);
  console.log(`  ✅ Saved: ${filename}\n`);

  const totalFields = courses.length * Object.keys(courses[0] || {}).length;
  const naCount = courses.reduce((sum, c) => sum + Object.values(c).filter(v => v === 'NA').length, 0);
  const fillRate = totalFields > 0 ? ((1 - naCount / totalFields) * 100).toFixed(1) : '0';

  console.log(`📊 Summary:`);
  console.log(`  University: ${universityName}`);
  console.log(`  Country: ${context.country}`);
  console.log(`  Currency: ${context.currency || 'detected'}`);
  console.log(`  Courses extracted: ${courses.length}`);
  console.log(`  Data fill rate: ${fillRate}%`);
  console.log(`  File: ${filename}`);
  console.log('\n✅ Done!');
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ Fatal error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
