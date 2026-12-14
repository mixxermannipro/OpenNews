const EXACT_TRACKING_PARAMS = new Set([
  'fbclid',
  'gclid',
  'dclid',
  'gbraid',
  'wbraid',
  'msclkid',
  'mc_cid',
  'mc_eid',
  'wt_mc',
  'wt_zmc',
  'ref_src',
  'icid',
  'cmpid',
  's_cid',
  'xtor',
  'at_medium',
  'at_campaign',
  'ns_mchannel',
  'ns_source',
  'ns_campaign',
  'smid',
  'sref',
  'igsh',
  'igshid',
  'si',
  'yclid',
  'mkt_tok',
]);

/**
 * Strips known ad, newsletter, and social tracking query parameters from a URL
 * while preserving legitimate content identifiers (e.g. `v`, `id`, `page`, `q`).
 */
export function cleanShareUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return rawUrl;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return rawUrl;
    }
    const keysToRemove: string[] = [];
    for (const key of parsed.searchParams.keys()) {
      const lower = key.toLowerCase();
      if (lower.startsWith('utm_') || EXACT_TRACKING_PARAMS.has(lower)) {
        keysToRemove.push(key);
      }
    }
    if (keysToRemove.length === 0) return parsed.toString();
    for (const key of keysToRemove) {
      parsed.searchParams.delete(key);
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}
