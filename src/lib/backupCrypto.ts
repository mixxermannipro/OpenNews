/**
 * Optionale Backup-Verschlüsselung mit Passphrase (Issue #274).
 *
 * Format: JSON-Hülle mit PBKDF2-SHA-256 (Schlüsselableitung aus der Passphrase)
 * + AES-GCM-256 (Verschlüsselung mit Prüfsumme). Falsche Passphrase oder eine
 * veränderte Datei schlagen fehl und werden verständlich gemeldet.
 * Die Hülle ist versions-unabhängig: Sie umschließt den Backup-Text jeder Version.
 * Ohne WebCrypto (sehr alte Browser) steht die Funktion nicht zur Verfügung.
 */

export const ENCRYPTED_BACKUP_KIND = 'opennews-backup-encrypted';
export const ENCRYPTED_BACKUP_VERSION = 1;
const KDF_ITERATIONS = 310_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

export interface EncryptedBackupEnvelope {
  kind: typeof ENCRYPTED_BACKUP_KIND;
  version: typeof ENCRYPTED_BACKUP_VERSION;
  createdAt: string;
  kdf: { name: 'PBKDF2'; hash: 'SHA-256'; iterations: number; salt: string };
  cipher: { name: 'AES-GCM'; iv: string };
  data: string;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function fromBase64(text: string): Uint8Array {
  const binary = atob(text);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

function requireSubtle(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Verschlüsselung wird in diesem Browser nicht unterstützt. Bitte ohne Passphrase exportieren oder ein aktuelles Gerät nutzen.');
  }
  return subtle;
}

async function deriveKey(passphrase: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const subtle = requireSubtle();
  const baseKey = await subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export function parseEncryptedBackup(text: string): EncryptedBackupEnvelope | null {
  if (text.length > 8_000_000) return null;
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (
    !isObject(data)
    || data.kind !== ENCRYPTED_BACKUP_KIND
    || data.version !== ENCRYPTED_BACKUP_VERSION
    || !isObject(data.kdf)
    || !isObject(data.cipher)
    || data.kdf.name !== 'PBKDF2'
    || data.kdf.hash !== 'SHA-256'
    || typeof data.kdf.iterations !== 'number'
    || !Number.isFinite(data.kdf.iterations)
    || data.kdf.iterations < 50_000
    || data.kdf.iterations > 2_000_000
    || typeof data.kdf.salt !== 'string'
    || typeof data.cipher.iv !== 'string'
    || typeof data.data !== 'string'
  ) {
    return null;
  }
  return data as unknown as EncryptedBackupEnvelope;
}

export function isEncryptedBackupText(text: string): boolean {
  return parseEncryptedBackup(text) !== null;
}

export async function encryptBackupText(plainText: string, passphrase: string): Promise<string> {
  if (passphrase.length < 8) {
    throw new Error('Die Passphrase muss mindestens 8 Zeichen lang sein.');
  }
  const subtle = requireSubtle();
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(passphrase, salt, KDF_ITERATIONS);
  const cipherText = await subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    new TextEncoder().encode(plainText),
  );
  const envelope: EncryptedBackupEnvelope = {
    kind: ENCRYPTED_BACKUP_KIND,
    version: ENCRYPTED_BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: KDF_ITERATIONS, salt: toBase64(salt) },
    cipher: { name: 'AES-GCM', iv: toBase64(iv) },
    data: toBase64(new Uint8Array(cipherText)),
  };
  return JSON.stringify(envelope, null, 2);
}

export async function decryptBackupText(envelopeText: string, passphrase: string): Promise<string> {
  const envelope = parseEncryptedBackup(envelopeText);
  if (!envelope) {
    throw new Error('Das ist keine lesbare verschlüsselte OpenNews-Sicherung.');
  }
  if (!passphrase) {
    throw new Error('Für diese verschlüsselte Sicherung wird eine Passphrase gebraucht. Bitte Passphrase eingeben und erneut importieren.');
  }
  const subtle = requireSubtle();
  try {
    const key = await deriveKey(passphrase, fromBase64(envelope.kdf.salt), envelope.kdf.iterations);
    const plain = await subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(envelope.cipher.iv) as BufferSource },
      key,
      fromBase64(envelope.data) as BufferSource,
    );
    return new TextDecoder().decode(plain);
  } catch {
    throw new Error('Falsche Passphrase oder die Datei wurde verändert. Es wurde nichts importiert.');
  }
}
