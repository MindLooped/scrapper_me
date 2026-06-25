import * as cheerio from 'cheerio';

export interface PageStructure {
  contentType: 'course-list' | 'course-detail' | 'unknown';
  itemSelector: string | null;
  linkSelector: string | null;
  linkAttribute: 'href' | 'data-url' | string;
  paginationSelector: string | null;
  description: string;
}

function findCommonPatterns($: cheerio.CheerioAPI, text: string): PageStructure {
  const lower = text.toLowerCase();

  const hasCourseGrid = $('[class*="course" i], [class*="program" i], [class*="degree" i]').length > 3;
  const hasTable = $('table').length > 0;
  const hasArticleList = $('article').length > 2;
  const hasLinkList = $('ul li a[href*="course" i], ul li a[href*="program" i], ul li a[href*="study" i]').length > 3;
  const hasCards = $('[class*="card" i]').length > 2;
  const isDetailPage = lower.includes('course description')
    || lower.includes('program description')
    || lower.includes('curriculum')
    || lower.includes('entry requirements');

  if (isDetailPage) {
    return {
      contentType: 'course-detail',
      itemSelector: null,
      linkSelector: null,
      linkAttribute: 'href',
      paginationSelector: null,
      description: 'Appears to be a single course detail page',
    };
  }

  if (hasTable) {
    const rows = $('table tr').length;
    if (rows > 3) {
      return {
        contentType: 'course-list',
        itemSelector: 'table tr[class*="course" i], table tr:not(:first-child)',
        linkSelector: 'a[href*="course" i], a[href*="program" i], a[href*="degree" i]',
        linkAttribute: 'href',
        paginationSelector: 'a[rel="next"], .pagination a, .pager a, a.next',
        description: `Table layout with ${rows} rows`,
      };
    }
  }

  if (hasCards) {
    return {
      contentType: 'course-list',
      itemSelector: '[class*="card" i]',
      linkSelector: '[class*="card" i] a[href]',
      linkAttribute: 'href',
      paginationSelector: 'a[rel="next"], .pagination a, .pager a, a.next',
      description: 'Card-based course listing',
    };
  }

  if (hasCourseGrid) {
    return {
      contentType: 'course-list',
      itemSelector: '[class*="course" i], [class*="program" i], [class*="degree" i]',
      linkSelector: '[class*="course" i] a[href], [class*="program" i] a[href], [class*="degree" i] a[href]',
      linkAttribute: 'href',
      paginationSelector: 'a[rel="next"], .pagination a, .pager a, a.next',
      description: 'Grid/list layout with course elements',
    };
  }

  if (hasArticleList) {
    return {
      contentType: 'course-list',
      itemSelector: 'article',
      linkSelector: 'article a[href]',
      linkAttribute: 'href',
      paginationSelector: 'a[rel="next"], .pagination a, a.next',
      description: 'Article-based listing',
    };
  }

  if (hasLinkList) {
    return {
      contentType: 'course-list',
      itemSelector: 'li',
      linkSelector: 'li a[href*="course" i], li a[href*="program" i], li a[href*="study" i]',
      linkAttribute: 'href',
      paginationSelector: 'a[rel="next"], .pagination a, a.next',
      description: 'List of links to courses',
    };
  }

  const allLinks = $('a[href]').length;
  const likelyCourseLinks = $('a[href*="course" i], a[href*="program" i], a[href*="master" i], a[href*="phd" i], a[href*="graduate" i], a[href*="postgraduate" i]').length;

  if (likelyCourseLinks > 3 || allLinks > 20) {
    return {
      contentType: 'course-list',
      itemSelector: null,
      linkSelector: 'a[href]',
      linkAttribute: 'href',
      paginationSelector: null,
      description: `Fallback: found ${likelyCourseLinks} course-related links out of ${allLinks} total`,
    };
  }

  return {
    contentType: 'unknown',
    itemSelector: null,
    linkSelector: null,
    linkAttribute: 'href',
    paginationSelector: null,
    description: 'Could not determine page structure',
  };
}

export function analyzeStructure(html: string, url: string): PageStructure {
  const $ = cheerio.load(html);
  const bodyText = $('body').text().slice(0, 10000);

  const structure = findCommonPatterns($, bodyText);

  const likelyCourseLinks = $('a[href*="course" i], a[href*="program" i], a[href*="master" i], a[href*="phd" i], a[href*="graduate" i], a[href*="postgraduate" i]').length;

  if (likelyCourseLinks > 5) {
    structure.description += ` | Found ${likelyCourseLinks} course-related links`;
  }

  return structure;
}
