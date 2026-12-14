import { createHash, timingSafeEqual } from 'node:crypto';
import { parseSyncDocument, SYNC_MAX_DOCUMENT_BYTES, type SyncDocument } from '../storage/deviceSync';

function constantTimeEqual(a: string, b: string): boolean {
  const hashA = createHash('sha256').update(a).digest();
  const hashB = createHash('sha256').update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

/**
 * Speicher für das Sync-Ziel auf einem Gerät, das den OpenNews-Server betreibt.
 * Bewusst nur im Arbeitsspeicher: Nach einem Neustart muss neu eingeladen (QR) werden.
 * Das Dokument verlässt nie dieses Gerät – andere Geräte holen es per Token ab.
 */
export class SyncHostStore {
  private token: string | null = null;
  private document: SyncDocument | null = null;

  enable(token: string): boolean {
    if (!/^[\w-]{16,128}$/.test(token)) return false;
    if (this.token !== null && !constantTimeEqual(this.token, token)) {
      this.document = null;
    }
    this.token = token;
    return true;
  }

  disable(token: string): boolean {
    if (!this.token || !constantTimeEqual(this.token, token)) return false;
    this.token = null;
    this.document = null;
    return true;
  }

  isEnabled(): boolean {
    return this.token !== null;
  }

  authorized(authorizationHeader: string | undefined): boolean {
    if (!this.token || !authorizationHeader) return false;
    return constantTimeEqual(authorizationHeader, `Bearer ${this.token}`);
  }

  getDocument(): SyncDocument | null {
    return this.document;
  }

  /** Nimmt ein Dokument entgegen, prüft Form + Byte-Größe und speichert die bereinigte Fassung. */
  putDocument(text: string): boolean {
    if (!this.token) return false;
    if (Buffer.byteLength(text, 'utf8') > SYNC_MAX_DOCUMENT_BYTES) return false;
    const doc = parseSyncDocument(text);
    if (!doc) return false;
    this.document = doc;
    return true;
  }
}
