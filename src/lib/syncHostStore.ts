import { parseSyncDocument, SYNC_MAX_DOCUMENT_BYTES, type SyncDocument } from './deviceSync';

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
    this.token = token;
    return true;
  }

  disable(token: string): boolean {
    if (!this.token || this.token !== token) return false;
    this.token = null;
    this.document = null;
    return true;
  }

  isEnabled(): boolean {
    return this.token !== null;
  }

  authorized(authorizationHeader: string | undefined): boolean {
    if (!this.token || !authorizationHeader) return false;
    return authorizationHeader === `Bearer ${this.token}`;
  }

  getDocument(): SyncDocument | null {
    return this.document;
  }

  /** Nimmt ein Dokument entgegen, prüft Form + Größe und speichert die bereinigte Fassung. */
  putDocument(text: string): boolean {
    if (!this.token) return false;
    if (text.length > SYNC_MAX_DOCUMENT_BYTES) return false;
    const doc = parseSyncDocument(text);
    if (!doc) return false;
    this.document = doc;
    return true;
  }
}

export const syncHostStore = new SyncHostStore();
