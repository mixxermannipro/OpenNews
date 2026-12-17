import { productData, type ChangelogEntry, type ChangelogHighlight } from './productData.ts';

export type { ChangelogEntry, ChangelogHighlight };

/* Derived directly from CHANGELOG.md at build/prerender time via productData.ts
   so normal releases automatically update /changelog/ and /changelog.xml. */
export const changelogEntries: ChangelogEntry[] = productData.changelogEntries;

function escapeFeedXml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function buildAtomFeedXml(feedBase: string, entries: readonly ChangelogEntry[]): string {
  const normalizedBase = feedBase.replace(/\/+$/, '');
  const feedUpdated = `${entries[0]?.date ?? '2026-01-01'}T00:00:00Z`;
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    `<feed xmlns="http://www.w3.org/2005/Atom">\n` +
    `  <title>OpenNews Changelog</title>\n` +
    `  <id>${escapeFeedXml(normalizedBase)}/changelog/</id>\n` +
    `  <link rel="self" href="${escapeFeedXml(normalizedBase)}/changelog.xml"/>\n` +
    `  <link rel="alternate" href="${escapeFeedXml(normalizedBase)}/changelog/"/>\n` +
    `  <updated>${feedUpdated}</updated>\n` +
    `  <author><name>OpenNews</name></author>\n` +
    entries
      .map(
        (entry) =>
          `  <entry>\n` +
          `    <title>Version ${escapeFeedXml(entry.version)} – ${escapeFeedXml(entry.title)}</title>\n` +
          `    <id>${escapeFeedXml(normalizedBase)}/changelog/#v${escapeFeedXml(entry.version)}</id>\n` +
          `    <link href="${escapeFeedXml(normalizedBase)}/changelog/"/>\n` +
          `    <updated>${entry.date}T00:00:00Z</updated>\n` +
          `    <summary>${escapeFeedXml(entry.summary)}</summary>\n` +
          `  </entry>\n`,
      )
      .join('') +
    `</feed>\n`
  );
}
