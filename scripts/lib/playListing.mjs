const PLAY_LIMITS = { shortDescription: 80, fullDescription: 4000 };

function sectionBetween(text, startMarker, endMarker) {
  const start = text.indexOf(startMarker);
  if (start === -1) throw new Error(`Missing section: ${startMarker}`);
  const from = start + startMarker.length;
  const end = endMarker ? text.indexOf(endMarker, from) : -1;
  if (endMarker && end === -1) throw new Error(`Missing section end: ${endMarker}`);
  return text.slice(from, end === -1 ? undefined : end);
}

function shortDescription(section) {
  const match = section.match(/^>\s*(.+)$/m);
  if (!match) throw new Error('Missing short description (blockquote)');
  return match[1].trim();
}

/**
 * Parse the DE/EN store texts from docs/store/play-store-listing.md into
 * the shape the Google Play Developer API expects.
 */
export function parseStoreListing(markdown) {
  const deShortSection = sectionBetween(markdown, '**Kurzbeschreibung**', '**Vollständige Beschreibung**');
  const deFull = sectionBetween(markdown, '**Vollständige Beschreibung**', '## English').trim();
  const enShortSection = sectionBetween(markdown, '**Short description**', '**Full description**');
  const enFull = sectionBetween(markdown, '**Full description**', '## Datensicherheit').trim();

  // The Play Developer API rejects committing a listing edit without a
  // title for the default language, so the (documented) app name is sent
  // along with every update.
  const listing = {
    'de-DE': { language: 'de-DE', title: 'OpenNews', shortDescription: shortDescription(deShortSection), fullDescription: deFull },
    'en-US': { language: 'en-US', title: 'OpenNews', shortDescription: shortDescription(enShortSection), fullDescription: enFull },
  };

  for (const [lang, entry] of Object.entries(listing)) {
    for (const field of ['shortDescription', 'fullDescription']) {
      const length = [...entry[field]].length;
      if (length === 0 || length > PLAY_LIMITS[field]) {
        throw new Error(`${lang} ${field} has ${length} characters (limit ${PLAY_LIMITS[field]})`);
      }
    }
    if (!entry.fullDescription.includes('AGPL-3.0-or-later')) {
      throw new Error(`${lang} fullDescription does not carry the canonical license wording`);
    }
  }
  return listing;
}

/** Short, non-sensitive diagnostic: lengths and first differing position. */
export function describeListingDiff(remote, desired) {
  if (!remote) return 'no remote listing';
  const parts = [];
  if (remote.shortDescription !== desired.shortDescription) {
    parts.push(`short remote=${remote.shortDescription?.length ?? 0} chars vs repo=${desired.shortDescription.length}`);
  }
  if (remote.fullDescription !== desired.fullDescription) {
    const a = remote.fullDescription ?? '';
    const b = desired.fullDescription;
    let i = 0;
    while (i < Math.min(a.length, b.length) && a[i] === b[i]) i += 1;
    parts.push(`full remote=${a.length} chars vs repo=${b.length}, first difference at ${i}`);
  }
  return parts.join('; ') || 'matches';
}

export function listingMatches(remote, desired) {
  return remote?.shortDescription === desired.shortDescription
    && remote?.fullDescription === desired.fullDescription;
}
