import assert from 'node:assert/strict';
import path from 'node:path';
import { beforeEach, describe, it } from 'node:test';
import {
  buildVersionPayload,
  parseVersionProperties,
  readAppVersion,
  readGitShortSha,
} from '../../../scripts/lib/appVersion.mjs';
import { APP_VERSION, APP_VERSION_CODE, formatBuildInfo } from './appVersion.ts';
import {
  applyPwaUpdate,
  dismissPwaUpdate,
  getPwaUpdateAvailable,
  getPwaUpdateCopy,
  notifyUpdateAvailable,
  subscribePwaUpdate,
} from './pwaUpdates.ts';

describe('appVersion helpers', () => {
  it('parses valid version.properties content', () => {
    const parsed = parseVersionProperties('versionCode=10\nversionName=0.2.1\n');
    assert.deepEqual(parsed, { version: '0.2.1', versionCode: 10 });
  });

  it('rejects invalid versionName or versionCode', () => {
    assert.throws(() => parseVersionProperties('versionCode=10\nversionName=invalid\n'));
    assert.throws(() => parseVersionProperties('versionCode=0\nversionName=0.2.1\n'));
  });

  it('reads repository version.properties aligned with app constants', () => {
    const repoRoot = path.resolve(import.meta.dirname, '../../..');
    const info = readAppVersion(repoRoot);
    assert.equal(info.version, APP_VERSION);
    assert.equal(info.versionCode, APP_VERSION_CODE);
  });

  it('builds structured version.json payload', () => {
    const payload = buildVersionPayload({
      version: '0.2.1',
      versionCode: 10,
      commit: 'abc1234',
      builtAt: '2026-12-07T00:00:00.000Z',
    });
    assert.deepEqual(payload, {
      version: '0.2.1',
      versionCode: 10,
      commit: 'abc1234',
      builtAt: '2026-12-07T00:00:00.000Z',
    });
  });

  it('prefers the actual git HEAD over a stale GITHUB_SHA env var', async () => {
    const { execFileSync } = await import('node:child_process');
    const fs = await import('node:fs');
    const os = await import('node:os');
    const pathModule = await import('node:path');
    const dir = fs.mkdtempSync(pathModule.join(os.tmpdir(), 'opennews-sha-'));
    try {
      execFileSync('git', ['init', '-q'], { cwd: dir });
      execFileSync('git', ['config', 'user.email', 'test@example.org'], { cwd: dir });
      execFileSync('git', ['config', 'user.name', 'Test'], { cwd: dir });
      fs.writeFileSync(pathModule.join(dir, 'file.txt'), 'x');
      execFileSync('git', ['add', '.'], { cwd: dir });
      execFileSync('git', ['commit', '-qm', 'one'], { cwd: dir });
      const headShort = execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], { cwd: dir, encoding: 'utf8' }).trim();
      // Simulate the Play Store flow: GITHUB_SHA still points at the
      // pre-bump dispatch commit while HEAD is the bump commit that the
      // artifact must identify itself with.
      const previous = process.env.GITHUB_SHA;
      process.env.GITHUB_SHA = '0000000000000000000000000000000000000000';
      try {
        assert.equal(readGitShortSha(dir), headShort);
      } finally {
        if (previous === undefined) delete process.env.GITHUB_SHA;
        else process.env.GITHUB_SHA = previous;
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('formats build info string with version and commit', () => {
    const formatted = formatBuildInfo();
    assert.ok(formatted.includes(`Version ${APP_VERSION}`));
    assert.ok(formatted.includes('Build '));
  });
});

describe('pwaUpdates store', () => {
  beforeEach(() => {
    dismissPwaUpdate();
  });

  it('notifies subscribers, applies update, and resets state', async () => {
    let listenerCalls = 0;
    let applyCalls = 0;
    const unsub = subscribePwaUpdate(() => {
      listenerCalls += 1;
    });

    assert.equal(getPwaUpdateAvailable(), false);
    notifyUpdateAvailable(() => {
      applyCalls += 1;
    });
    assert.equal(getPwaUpdateAvailable(), true);
    assert.equal(listenerCalls, 1);

    await applyPwaUpdate();
    assert.equal(applyCalls, 1);
    assert.equal(getPwaUpdateAvailable(), false);
    unsub();
  });

  it('allows dismissing update banner cleanly', () => {
    notifyUpdateAvailable(() => {});
    assert.equal(getPwaUpdateAvailable(), true);
    dismissPwaUpdate();
    assert.equal(getPwaUpdateAvailable(), false);
  });

  it('provides localized update banner labels', () => {
    assert.equal(getPwaUpdateCopy('de').reload, 'Neu laden');
    assert.equal(getPwaUpdateCopy('en').reload, 'Reload');
  });
});
