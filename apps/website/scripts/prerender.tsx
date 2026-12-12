import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadEnv } from 'vite';

Object.assign(process.env, loadEnv('production', process.cwd(), 'VITE_'));

const { renderDocument } = await import('../src/document');
const { canonicalFor, routes } = await import('../src/content/meta');
const { changelogEntries } = await import('../src/content/changelog');
const { isPreview, site } = await import('../src/content/site');
const paths = Object.keys(routes) as Array<keyof typeof routes>;
const output = 'dist';
const template = await readFile(join(output, 'index.html'), 'utf8');

for (const path of paths) {
  const directory = path === '/' || path === '/404' ? output : join(output, path.slice(1));
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, path === '/404' ? '404.html' : 'index.html'), renderDocument(template, path));
}

const sitemap = isPreview ? [] : paths.flatMap(path => canonicalFor(path) ?? []);
const escapeXml = (url: string) => url.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
await writeFile(join(output, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  sitemap.map(url => `  <url><loc>${escapeXml(url)}</loc></url>\n`).join('') + '</urlset>\n');
await writeFile(join(output, 'robots.txt'), 'User-agent: *\nAllow: /\n' +
  (isPreview ? '' : `Sitemap: ${site.url}/sitemap.xml\n`));

/* Own changelog as Atom feed (#281) – generated from the same entries as the
   visible /changelog/ page, with absolute links on the production host. */
const feedBase = site.url ?? 'https://opennews-app.pages.dev';
const escapeFeedXml = (text: string) => text
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');
const feedUpdated = `${changelogEntries[0]?.date ?? '2026-01-01'}T00:00:00Z`;
const atomFeed = '<?xml version="1.0" encoding="UTF-8"?>\n' +
  `<feed xmlns="http://www.w3.org/2005/Atom">\n` +
  `  <title>OpenNews Changelog</title>\n` +
  `  <id>${escapeFeedXml(feedBase)}/changelog/</id>\n` +
  `  <link rel="self" href="${escapeFeedXml(feedBase)}/changelog.xml"/>\n` +
  `  <link rel="alternate" href="${escapeFeedXml(feedBase)}/changelog/"/>\n` +
  `  <updated>${feedUpdated}</updated>\n` +
  `  <author><name>OpenNews</name></author>\n` +
  changelogEntries.map((entry) => `  <entry>\n` +
    `    <title>Version ${escapeFeedXml(entry.version)} – ${escapeFeedXml(entry.title)}</title>\n` +
    `    <id>${escapeFeedXml(feedBase)}/changelog/#v${escapeFeedXml(entry.version)}</id>\n` +
    `    <link href="${escapeFeedXml(feedBase)}/changelog/"/>\n` +
    `    <updated>${entry.date}T00:00:00Z</updated>\n` +
    `    <summary>${escapeFeedXml(entry.summary)}</summary>\n` +
    `  </entry>\n`).join('') +
  `</feed>\n`;
await writeFile(join(output, 'changelog.xml'), atomFeed);
if (isPreview) {
  const headers = await readFile(join(output, '_headers'), 'utf8');
  await writeFile(join(output, '_headers'), headers.replace('/*\n', '/*\n  X-Robots-Tag: noindex, nofollow\n'));
}
