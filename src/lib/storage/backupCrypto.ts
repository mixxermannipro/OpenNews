/**
 * Optionale Backup-Verschlüsselung mit Passphrase (Issue #274).
 *
 * Format: JSON-Hülle mit PBKDF2-SHA-256 (Schlüsselableitung aus der Passphrase)
 * + AES-GCM-256 (Verschlüsselung mit Prüfsumme). Falsche Passphrase oder eine
 * veränderte Datei schlagen fehl und werden verständlich gemeldet.
 * Die Hülle ist versions-unabhängig: Sie umschließt den Backup-Text jeder Version.
 * Ohne WebCrypto (sehr alte Browser) steht die Funktion nicht zur Verfügung.
 */

import type { AppLanguage } from '../../types/news';
import { base64ToUint8Array, uint8ArrayToBase64 } from './base64';

export type BackupCryptoErrorCode =
  | 'backup_crypto_unsupported'
  | 'backup_passphrase_too_short'
  | 'backup_invalid_envelope'
  | 'backup_passphrase_required'
  | 'backup_decrypt_failed';

export class BackupCryptoError extends Error {
  readonly code: BackupCryptoErrorCode;
  constructor(code: BackupCryptoErrorCode) {
    super(code);
    this.name = 'BackupCryptoError';
    this.code = code;
  }
}

const BACKUP_CRYPTO_MESSAGES: Record<AppLanguage, Record<BackupCryptoErrorCode, string>> = {
  de: {
    backup_crypto_unsupported: 'Verschlüsselung wird in diesem Browser nicht unterstützt. Bitte ohne Passphrase exportieren oder ein aktuelles Gerät nutzen.',
    backup_passphrase_too_short: 'Die Passphrase muss mindestens 8 Zeichen lang sein.',
    backup_invalid_envelope: 'Das ist keine lesbare verschlüsselte OpenNews-Sicherung.',
    backup_passphrase_required: 'Für diese verschlüsselte Sicherung wird eine Passphrase gebraucht. Bitte Passphrase eingeben und erneut importieren.',
    backup_decrypt_failed: 'Falsche Passphrase oder die Datei wurde verändert. Es wurde nichts importiert.',
  },
  en: {
    backup_crypto_unsupported: 'Encryption is not supported in this browser. Export without a passphrase or use an up-to-date device.',
    backup_passphrase_too_short: 'The passphrase must be at least 8 characters long.',
    backup_invalid_envelope: 'This is not a readable encrypted OpenNews backup.',
    backup_passphrase_required: 'A passphrase is required for this encrypted backup. Enter it and import again.',
    backup_decrypt_failed: 'Wrong passphrase or the file has been altered. Nothing was imported.',
  },
  fr: {
    backup_crypto_unsupported: 'Le chiffrement n’est pas pris en charge par ce navigateur. Exportez sans phrase secrète ou utilisez un appareil récent.',
    backup_passphrase_too_short: 'La phrase secrète doit contenir au moins 8 caractères.',
    backup_invalid_envelope: 'Cette sauvegarde OpenNews chiffrée n’est pas lisible.',
    backup_passphrase_required: 'Une phrase secrète est requise pour cette sauvegarde chiffrée. Saisissez-la puis réimportez.',
    backup_decrypt_failed: 'Phrase secrète incorrecte ou fichier modifié. Rien n’a été importé.',
  },
  es: {
    backup_crypto_unsupported: 'El cifrado no es compatible con este navegador. Exporta sin frase de paso o usa un dispositivo actualizado.',
    backup_passphrase_too_short: 'La frase de paso debe tener al menos 8 caracteres.',
    backup_invalid_envelope: 'Esta no es una copia de seguridad cifrada legible de OpenNews.',
    backup_passphrase_required: 'Se requiere una frase de paso para esta copia cifrada. Introdúcela y vuelve a importar.',
    backup_decrypt_failed: 'Frase de paso incorrecta o archivo modificado. No se importó nada.',
  },
  it: {
    backup_crypto_unsupported: 'La crittografia non è supportata in questo browser. Esporta senza passphrase o usa un dispositivo aggiornato.',
    backup_passphrase_too_short: 'La passphrase deve contenere almeno 8 caratteri.',
    backup_invalid_envelope: 'Questo non è un backup cifrato leggibile di OpenNews.',
    backup_passphrase_required: 'Per questo backup cifrato è necessaria una passphrase. Inseriscila e importa di nuovo.',
    backup_decrypt_failed: 'Passphrase errata o file modificato. Nulla è stato importato.',
  },
  pt: {
    backup_crypto_unsupported: 'A encriptação não é suportada neste navegador. Exporte sem frase-passe ou use um dispositivo atualizado.',
    backup_passphrase_too_short: 'A frase-passe deve ter pelo menos 8 caracteres.',
    backup_invalid_envelope: 'Esta não é uma cópia de segurança encriptada legível do OpenNews.',
    backup_passphrase_required: 'É necessária uma frase-passe para esta cópia encriptada. Introduza-a e importe novamente.',
    backup_decrypt_failed: 'Frase-passe incorreta ou ficheiro alterado. Nada foi importado.',
  },
};

export function formatBackupCryptoError(code: BackupCryptoErrorCode, lang: AppLanguage = 'de'): string {
  return (BACKUP_CRYPTO_MESSAGES[lang] ?? BACKUP_CRYPTO_MESSAGES.de)[code];
}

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

function requireSubtle(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new BackupCryptoError('backup_crypto_unsupported');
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
    throw new BackupCryptoError('backup_passphrase_too_short');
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
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: KDF_ITERATIONS, salt: uint8ArrayToBase64(salt) },
    cipher: { name: 'AES-GCM', iv: uint8ArrayToBase64(iv) },
    data: uint8ArrayToBase64(new Uint8Array(cipherText)),
  };
  return JSON.stringify(envelope, null, 2);
}

export async function decryptBackupText(envelopeText: string, passphrase: string): Promise<string> {
  const envelope = parseEncryptedBackup(envelopeText);
  if (!envelope) {
    throw new BackupCryptoError('backup_invalid_envelope');
  }
  if (!passphrase) {
    throw new BackupCryptoError('backup_passphrase_required');
  }
  const subtle = requireSubtle();
  try {
    const key = await deriveKey(passphrase, base64ToUint8Array(envelope.kdf.salt), envelope.kdf.iterations);
    const plain = await subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToUint8Array(envelope.cipher.iv) as BufferSource },
      key,
      base64ToUint8Array(envelope.data) as BufferSource,
    );
    return new TextDecoder().decode(plain);
  } catch {
    throw new BackupCryptoError('backup_decrypt_failed');
  }
}
