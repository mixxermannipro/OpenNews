import ipaddr from 'ipaddr.js';

export function isPublicAddress(address: string): boolean {
  const parsed = ipaddr.process(address);
  return parsed.range() === 'unicast' &&
    (parsed.kind() === 'ipv4' || parsed.match(ipaddr.IPv6.parse('2000::'), 3));
}

const ALLOWED_PORTS = new Set(['', '80', '443', '8080', '8443']);

export function isSafeHttpUrl(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return false;
    if (!ALLOWED_PORTS.has(url.port)) return false;
    const rawHost = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (!rawHost || rawHost.includes('..')) return false;
    const host = rawHost.replace(/\.$/, '');
    if (!host) return false;
    if (ipaddr.isValid(host)) return isPublicAddress(host);
    const labels = host.split('.');
    if (labels.length < 2 || labels.some((label) => !label)) return false;
    return (
      !host.endsWith('.localhost')
      && !host.endsWith('.local')
      && !host.endsWith('.internal')
      && !host.endsWith('.home.arpa')
      && !host.endsWith('.localdomain')
    );
  } catch {
    return false;
  }
}

export function publicHttpUrl(value: string): string | null {
  if (!isSafeHttpUrl(value)) return null;
  const url = new URL(value);
  url.hash = '';
  return url.toString();
}
