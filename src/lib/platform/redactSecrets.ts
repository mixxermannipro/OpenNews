/**
 * Redacts API keys and credentials from error/log text.
 * Shared by the server proxies (via `api/originGuard`) and the client
 * error boundary, so no log or error view can leak a real key.
 * Safe for the browser bundle: no Node or server-only imports.
 */
export function redactSecrets(input: string, apiKey?: string): string {
  if (!input) return '';
  let redacted = input
    // URL query parameters: ?key=…, &api_key=…, &access_token=…
    .replace(
      /([?&](?:api[_-]?key|access[_-]?token|auth[_-]?token|token|secret|password|key)=)[^&\s"',;]+/gi,
      '$1[REDACTED]',
    )
    // Labelled assignments: apiKey=…, x-api-key: …, password: …
    .replace(
      /\b(api[_-]?key|x-api-key|access[_-]?token|auth[_-]?token|token|secret|password|passwd)\b(\s*[:=]\s*)[^\s,;"']+/gi,
      '$1$2[REDACTED]',
    )
    .replace(/\bAIza[A-Za-z0-9_-]{10,}\b/g, '[REDACTED]')
    .replace(/\bsk-(?:proj-|ant-|or-|live-|test-)?[A-Za-z0-9_-]{10,}\b/g, '[REDACTED]')
    .replace(/\bsk_[A-Za-z0-9_-]{10,}\b/g, '[REDACTED]')
    .replace(/\bgsk_[A-Za-z0-9_-]{10,}\b/g, '[REDACTED]')
    .replace(/\bmistral-[A-Za-z0-9_-]{8,}\b/g, '[REDACTED]')
    .replace(/\bBearer\s+[A-Za-z0-9._:/+=-]{8,}/gi, 'Bearer [REDACTED]');
  const trimmedKey = apiKey?.trim();
  if (trimmedKey && trimmedKey.length >= 6) {
    redacted = redacted.split(trimmedKey).join('[REDACTED]');
  }
  return redacted;
}
