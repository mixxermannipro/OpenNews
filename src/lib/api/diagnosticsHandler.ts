import { isDiagnostic } from '../platform/diagnosticEvents.ts';
import type { ApiResult } from './types.ts';

export function handleDiagnosticsPost(body: Record<string, unknown> | null, enabled: boolean): ApiResult {
  if (!enabled) return { status: 404, body: null, kind: 'empty' };
  if (!body || !isDiagnostic(body.event) || Object.keys(body).length !== 1) {
    return { status: 400, body: null, kind: 'empty' };
  }
  console.info(JSON.stringify({ event: body.event, hour: Math.floor(Date.now() / 3_600_000) }));
  return { status: 204, body: null, kind: 'empty' };
}
