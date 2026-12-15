import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateAndroidArtifact,
  findEmbeddedVersionEntry,
} from './verifyAndroidArtifact.mjs';

const GOOD_ENTRIES = [
  'BundleConfig.pb',
  'base/manifest/AndroidManifest.xml',
  'base/assets/public/index.html',
  'base/assets/public/version.json',
  'base/assets/public/assets/index-abc.js',
];
const GOOD_EMBEDDED = { version: '0.4.0', versionCode: 15, commit: 'ab043c7', builtAt: '2026-12-15T06:00:00.000Z' };
const EXPECTED = { versionName: '0.4.0', versionCode: 15, commit: 'ab043c7a95ef96435db6f2166207cab25dbf659b' };

test('findEmbeddedVersionEntry finds the Capacitor web payload in an AAB', () => {
  assert.equal(findEmbeddedVersionEntry(GOOD_ENTRIES), 'base/assets/public/version.json');
  assert.equal(findEmbeddedVersionEntry(['assets/public/version.json']), 'assets/public/version.json');
  assert.equal(findEmbeddedVersionEntry(['public/version.json']), 'public/version.json');
  assert.equal(findEmbeddedVersionEntry(['index.html']), null);
});

test('a matching artifact passes all checks', () => {
  const result = evaluateAndroidArtifact({
    fileName: 'OpenNews-15.aab',
    entries: GOOD_ENTRIES,
    embeddedVersion: GOOD_EMBEDDED,
    expected: EXPECTED,
  });
  assert.equal(result.ok, true, JSON.stringify(result.checks.filter(c => !c.ok)));
});

test('wrong versionCode in filename is rejected (wrong-tag protection)', () => {
  const result = evaluateAndroidArtifact({
    fileName: 'OpenNews-14.aab',
    entries: GOOD_ENTRIES,
    embeddedVersion: GOOD_EMBEDDED,
    expected: EXPECTED,
  });
  assert.equal(result.ok, false);
  assert.ok(result.checks.some(c => c.name === 'filename-version-code' && !c.ok));
});

test('embedded version/code/commit mismatches are rejected', () => {
  for (const embeddedVersion of [
    { ...GOOD_EMBEDDED, version: '0.3.2' },
    { ...GOOD_EMBEDDED, versionCode: 14 },
    { ...GOOD_EMBEDDED, commit: 'deadbeef' },
    { ...GOOD_EMBEDDED, commit: 'dev' },
    null,
  ]) {
    const result = evaluateAndroidArtifact({
      fileName: 'OpenNews-15.aab',
      entries: GOOD_ENTRIES,
      embeddedVersion,
      expected: EXPECTED,
    });
    assert.equal(result.ok, false, JSON.stringify(embeddedVersion));
  }
});

test('commit comparison accepts short vs full SHA in either direction', () => {
  const result = evaluateAndroidArtifact({
    fileName: 'app-release.aab',
    entries: GOOD_ENTRIES,
    embeddedVersion: GOOD_EMBEDDED,
    expected: { versionName: '0.4.0', versionCode: 15, commit: 'ab043c7' },
  });
  assert.equal(result.ok, true, JSON.stringify(result.checks.filter(c => !c.ok)));
});

test('missing AAB manifest entry is rejected', () => {
  const result = evaluateAndroidArtifact({
    fileName: 'OpenNews-15.aab',
    entries: GOOD_ENTRIES.filter(e => !e.includes('AndroidManifest')),
    embeddedVersion: GOOD_EMBEDDED,
    expected: EXPECTED,
  });
  assert.equal(result.ok, false);
  assert.ok(result.checks.some(c => c.name === 'aab-manifest-present' && !c.ok));
});
