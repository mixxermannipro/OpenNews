import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  clearTransferLog,
  getTransferLog,
  recipientHostOf,
  recordTransfer,
  sanitizeTransferEntry,
} from './transparencyLog.ts';
import {
  decryptBackupText,
  encryptBackupText,
  formatBackupCryptoError,
  isEncryptedBackupText,
  parseEncryptedBackup,
} from './backupCrypto.ts';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear() { data.clear(); },
    getItem(key: string) { return data.get(key) ?? null; },
    key(index: number) { return [...data.keys()][index] ?? null; },
    removeItem(key: string) { data.delete(key); },
    setItem(key: string, value: string) { data.set(key, String(value)); },
  };
}

describe('transparency log (Issue #274)', () => {
  it('records newest first, caps entries, and never stores article content', () => {
    const storage = memoryStorage();
    recordTransfer({ category: 'feed', recipient: 'OpenNews-Server', path: 'server', at: 1000 }, storage);
    recordTransfer({ category: 'ai', recipient: 'Google Gemini', path: 'server', at: 2000 }, storage);
    const log = getTransferLog(storage);
    assert.equal(log.length, 2);
    assert.equal(log[0].category, 'ai');
    assert.equal(log[1].path, 'server');
    const serialized = JSON.stringify(log);
    assert.equal(/artikeltext|prompt|sk-/i.test(serialized), false);
    clearTransferLog(storage);
    assert.deepEqual(getTransferLog(storage), []);
  });

  it('sanitizes tampered entries and extracts only the host from URLs', () => {
    assert.equal(sanitizeTransferEntry({ at: 'x', category: 'feed', recipient: 'a', path: 'server' }), null);
    assert.equal(sanitizeTransferEntry({ at: 1, category: 'unbekannt', recipient: 'a', path: 'server' }), null);
    assert.equal(sanitizeTransferEntry(null), null);
    assert.equal(recipientHostOf('https://www.tagesschau.de/xml/rss2/?q=geheim'), 'www.tagesschau.de');
    assert.equal(recipientHostOf('keine url'), 'Unbekannt');
  });
});

describe('backup passphrase encryption (Issue #274)', () => {
  it('round-trips, rejects wrong passphrases and tampered data', async () => {
    const plain = JSON.stringify({ version: 2, eigentuemer: 'Mein Profil mit Ümläuten' });
    const encrypted = await encryptBackupText(plain, 'mein-geheimes-passwort');
    assert.equal(encrypted.includes('Mein Profil'), false);
    assert.equal(isEncryptedBackupText(encrypted), true);
    assert.equal(parseEncryptedBackup(encrypted)?.kind, 'opennews-backup-encrypted');

    assert.equal(await decryptBackupText(encrypted, 'mein-geheimes-passwort'), plain);
    await assert.rejects(() => decryptBackupText(encrypted, 'falsches-passwort'), { code: 'backup_decrypt_failed', message: 'backup_decrypt_failed' });
    await assert.rejects(() => decryptBackupText(encrypted, ''), { code: 'backup_passphrase_required', message: 'backup_passphrase_required' });

    const tampered = JSON.parse(encrypted) as { data: string };
    tampered.data = tampered.data.slice(0, -4) + 'AAAA';
    await assert.rejects(
      () => decryptBackupText(JSON.stringify(tampered), 'mein-geheimes-passwort'),
      { code: 'backup_decrypt_failed', message: 'backup_decrypt_failed' },
    );
  });

  it('enforces a minimum passphrase length and rejects foreign envelopes', async () => {
    await assert.rejects(() => encryptBackupText('{}', 'kurz'), { code: 'backup_passphrase_too_short', message: 'backup_passphrase_too_short' });
    for (const lang of ['de', 'en', 'fr', 'es', 'it', 'pt'] as const) {
      assert.ok(formatBackupCryptoError('backup_decrypt_failed', lang).length > 5);
      if (lang !== 'de') {
        assert.doesNotMatch(formatBackupCryptoError('backup_decrypt_failed', lang), /Falsche Passphrase|wurde verändert/);
      }
    }
    assert.equal(isEncryptedBackupText('{"version":2}'), false);
    assert.equal(parseEncryptedBackup('kein json'), null);
    assert.equal(parseEncryptedBackup(JSON.stringify({
      kind: 'opennews-backup-encrypted', version: 99,
      kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: 310_000, salt: 'AA==' },
      cipher: { name: 'AES-GCM', iv: 'AA==' }, data: 'AA==',
    })), null);
  });
});
