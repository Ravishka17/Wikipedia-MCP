import * as cheerio from 'cheerio';
import TurndownService from 'turndown';
import gfmPlugin from 'turndown-plugin-gfm';

// ── Wikipedia HTML → clean Markdown ──────────────────────────────────────────
// Input: the rendered HTML from the MediaWiki `action=parse` API.
// Output: Markdown without images, navboxes, edit links, hatnotes or styles,
// with absolute links and a flattened infobox.

const REMOVE_SELECTORS = [
  'style', 'script', 'link', 'meta',
  '.mw-editsection', '.mw-cite-backlink',
  '.noprint:not(.Inline-Template)',
  '.navbox', '.navbox-styles', '.vertical-navbox', '.sidebar',
  '.metadata', '.ambox', '.hatnote', '.shortdescription',
  '.mw-empty-elt', '.printfooter', '.catlinks',
  '.mw-authority-control', '.sistersitebox', '.side-box', '.gallery',
];

// Footnote markers that Turndown escapes, e.g. \[1\] \[a\] \[citation needed\]
const ESCAPED_MARKER_RE = /\\\[(\d{1,3}|[a-z]|note \d{1,3}|citation needed)\\\]/gi;
const MARKER_RE = /\[(\d{1,3}|[a-z]|note \d{1,3}|citation needed)\]/gi;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function createTurndown(): TurndownService {
  const td = new TurndownService({
    headingStyle: 'atx',
    bulletListMarker: '-',
    codeBlockStyle: 'fenced',
    emDelimiter: '_',
    strongDelimiter: '**',
    linkStyle: 'inlined',
  });
  td.use(gfmPlugin.gfm);
  td.remove(['style', 'script']);
  return td;
}

export function wikipediaHtmlToMarkdown(
  html: string,
  origin: string
): { markdown: string; summary: string } {
  // Wrap everything in one <div> so that $root is always a Cheerio<Element>
  // (using $.root() would make it Cheerio<Document> and break the types).
  const $ = cheerio.load(`<div id="wp-root">${html}</div>`, null, false);
  const $wrap = $('#wp-root');
  const $parser = $wrap.find('.mw-parser-output').first();
  const $root = $parser.length ? $parser : $wrap;

  // 1. Remove noise
  $root.find(REMOVE_SELECTORS.join(',')).remove();

  // 2. Footnote markers: <sup class="reference"><a>[1]</a></sup> → plain "[1]"
  $root.find('sup.reference, sup.Inline-Template').each((_, el) => {
    $(el).replaceWith(escapeHtml($(el).text()));
  });

  // 3. Figures: keep the caption text, drop the image
  $root.find('figure').each((_, el) => {
    const caption = $(el).find('figcaption').first().text().replace(/\s+/g, ' ').trim();
    if (caption) $(el).replaceWith(`<p><em>${escapeHtml(caption)}</em></p>`);
    else $(el).remove();
  });
  $root.find('.thumb').each((_, el) => {
    const caption = $(el).find('.thumbcaption').first().text().replace(/\s+/g, ' ').trim();
    if (caption) $(el).replaceWith(`<p><em>${escapeHtml(caption)}</em></p>`);
    else $(el).remove();
  });
  $root.find('img').remove();

  // 4. Links: absolute URLs, no titles, unwrap redlinks / in-page anchors / empty links
  $root.find('a').each((_, el) => {
    const $a = $(el);
    const href = $a.attr('href') ?? '';
    const isDead = !href || href.startsWith('#') || $a.hasClass('new') || href.includes('redlink=1');
    const isEmpty = !$a.text().trim() && $a.find('*').length === 0;
    if (isEmpty) { $a.remove(); return; }
    if (isDead) { $a.replaceWith($a.contents()); return; }
    let abs = href;
    if (href.startsWith('//')) abs = `https:${href}`;
    else if (href.startsWith('/')) abs = `${origin}${href}`;
    $a.attr('href', abs);
    $a.removeAttr('title');
    $a.removeAttr('rel');
  });

  // 5. Summary: first real paragraph of the lead section, as plain text
  let summary = '';
  $root.children('p').each((_, el) => {
    const text = $(el).text().replace(MARKER_RE, '').replace(/\s+/g, ' ').trim();
    if (text.length >= 40) { summary = text; return false; }
    return undefined;
  });
  if (summary.length > 500) summary = summary.substring(0, 500) + '...';

  // 6. Infobox: flatten the table into "- **Label**: value" lines
  $root.find('table.infobox').each((_, table) => {
    const items: string[] = [];
    $(table).find('tr').each((__, tr) => {
      const $tr = $(tr);
      const $th = $tr.children('th').first();
      const $td = $tr.children('td').first();
      const th = ($th.html() ?? '').trim();
      const td = ($td.html() ?? '').trim();
      const thText = $th.text().trim();
      const tdText = $td.text().trim();
      if (thText && tdText) items.push(`<li><strong>${th}</strong>: ${td}</li>`);
      else if (thText) items.push(`<li><strong>${th}</strong></li>`);
      else if (tdText) items.push(`<li>${td}</li>`);
    });
    if (items.length) $(table).replaceWith(`<ul>${items.join('')}</ul>`);
    else $(table).remove();
  });

  // 7. Convert
  const markdown = createTurndown()
    .turndown($root.html() ?? '')
    .replace(ESCAPED_MARKER_RE, '[$1]')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { markdown, summary };
}
