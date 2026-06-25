import ExcelJS from 'exceljs';
import { Course, COURSE_HEADERS, COURSE_FIELD_ORDER } from '../schema.js';

export async function writeToExcel(courses: Course[], universityName: string): Promise<string> {
  const safeName = universityName
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .replace(/\s+/g, '_')
    .toLowerCase();

  const date = new Date().toISOString().split('T')[0];
  const filename = `output/${safeName}_courses_${date}.xlsx`;

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(universityName.slice(0, 31));

  const headerRow = sheet.addRow(COURSE_HEADERS);

  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF2F5496' },
  };

  for (const course of courses) {
    const values = COURSE_FIELD_ORDER.map(field => course[field] ?? 'NA');
    sheet.addRow(values);
  }

  sheet.columns.forEach((column) => {
    let maxLength = 0;
    if (column.eachCell) {
      column.eachCell({ includeEmpty: true }, (cell) => {
        const val = cell.value?.toString() || '';
        maxLength = Math.max(maxLength, val.length);
      });
    }
    column.width = Math.min(Math.max(maxLength + 2, 15), 50);
  });

  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: courses.length + 1, column: COURSE_HEADERS.length },
  };

  await workbook.xlsx.writeFile(filename);
  return filename;
}
