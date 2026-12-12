import { safeStorageGet, safeStorageSet, safeStorageRemove } from './storage';

/**
 * Transparenz-Log (Issue #274): Der Nutzer sieht lokal, wann zuletzt was wohin ging.
 * Gespeichert werden ausschließlich Zeitpunkt, Kategorie, Empfänger und Weg
 * (über eigenen Server / direkt / auf dem Gerät) – **keine Inhalte**, keine URLs mit Pfaden,
 * keine Artikeltexte oder Schlüssel. Die Liste bleibt auf dem Gerät und ist löschbar.
 */

export const TRANSFER_LOG_STORAGE_KEY = 'opennews_transparency_log';
export const TRANSFER_LOG_MAX_ENTRIES = 200;

export type TransferCategory = 'feed' | 'feed-direct' | 'extract' | 'ai' | 'tts';
export type TransferPath = 'server' | 'direct' | 'device';

export interface TransferLogEntry {
  at: number;
  category: TransferCategory;
  /** Empfänger in Worten, z. B. „OpenNews-Server", „Google Gemini", „Die Quelle app.de" – ohne Pfad/Query */
  recipient: string;
  path: TransferPath;
}

const CATEGORIES: readonly TransferCategory[] = ['feed', 'feed-direct', 'extract', 'ai', 'tts'];
const PATHS: readonly TransferPath[] = ['server', 'direct', 'device'];

function sanitizeHost(value: string): string {
  const cleaned = value.replace(/[\s]+/g, ' ').trim().slice(0, 80);
  return cleaned || 'Unbekannt';
}

export function sanitizeTransferEntry(raw: unknown): TransferLogEntry | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.at !== 'number' || !Number.isFinite(item.at)) return null;
  if (typeof item.category !== 'string' || !(CATEGORIES as readonly string[]).includes(item.category)) return null;
  if (typeof item.recipient !== 'string' || !item.recipient.trim()) return null;
  const path = PATHS.includes(item.path as TransferPath) ? (item.path as TransferPath) : 'direct';
  return {
    at: item.at,
    category: item.category as TransferCategory,
    recipient: sanitizeHost(item.recipient),
    path,
  };
}

export function recordTransfer(entry: Omit<TransferLogEntry, 'at'> & { at?: number }, storage?: Storage | null): void {
  try {
    const current = getTransferLog(storage);
    const next: TransferLogEntry[] = [
      { ...entry, recipient: sanitizeHost(entry.recipient), at: entry.at ?? Date.now() },
      ...current,
    ].slice(0, TRANSFER_LOG_MAX_ENTRIES);
    safeStorageSet(TRANSFER_LOG_STORAGE_KEY, next, storage ?? undefined);
  } catch {
    // Transparenz-Log darf den eigentlichen Abruf nie stören
  }
}

/** Hostname (ohne Pfad/Query) aus einer URL – oder null, wenn ungültig. */
export function recipientHostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return 'Unbekannt';
  }
}

export function getTransferLog(storage?: Storage | null): TransferLogEntry[] {
  const raw = safeStorageGet<unknown>(TRANSFER_LOG_STORAGE_KEY, [], storage ?? undefined);
  if (!Array.isArray(raw)) return [];
  return raw
    .map(sanitizeTransferEntry)
    .filter((entry): entry is TransferLogEntry => entry !== null)
    .sort((a, b) => b.at - a.at)
    .slice(0, TRANSFER_LOG_MAX_ENTRIES);
}

export function clearTransferLog(storage?: Storage | null): void {
  safeStorageRemove(TRANSFER_LOG_STORAGE_KEY, storage ?? undefined);
}
