/**
 * Pure identity checks for a built Android artifact (AAB) against the
 * intended release. The native manifest's versionName/versionCode come
 * from the same `version.properties` (guarded in release-version.gradle
 * and by build-release.sh asserting the override code), so verifying the
 * artifact's filename and its embedded web `version.json` — versionName,
 * versionCode, commit — proves the shipped bundle is the intended release
 * and cannot land under a wrong tag/code.
 */

export function findEmbeddedVersionEntry(entries) {
  const candidates = (entries ?? []).filter((entry) =>
    entry === 'assets/public/version.json'
    || entry.endsWith('/assets/public/version.json')
    || entry === 'public/version.json'
    || entry.endsWith('/public/version.json'));
  if (!candidates.length) return null;
  // Prefer the Capacitor assets payload; otherwise the shortest path.
  return candidates.find((entry) => entry.includes('assets/public/')) ?? candidates.sort((a, b) => a.length - b.length)[0];
}

function commitMatches(actual, expected) {
  if (!actual || !expected) return false;
  const a = String(actual).toLowerCase();
  const e = String(expected).toLowerCase();
  const len = Math.min(a.length, e.length);
  return len >= 7 && a.slice(0, len) === e.slice(0, len);
}

export function evaluateAndroidArtifact({ fileName = '', entries = [], embeddedVersion = null, expected }) {
  const checks = [];
  const add = (name, ok, detail) => checks.push({ name, ok: Boolean(ok), detail });

  const hasManifest = (entries ?? []).some((entry) => entry.endsWith('base/manifest/AndroidManifest.xml'));
  add('aab-manifest-present', hasManifest, hasManifest ? 'base/manifest/AndroidManifest.xml present' : 'no base manifest in bundle');

  const fileMatch = /^OpenNews-(\d+)\.aab$/.exec(fileName);
  if (fileMatch) {
    add(
      'filename-version-code',
      Number(fileMatch[1]) === expected.versionCode,
      `filename code ${fileMatch[1]} vs expected ${expected.versionCode}`,
    );
  } else {
    add('filename-version-code', true, `filename ${fileName || '(unnamed)'} carries no code to check`);
  }

  const embeddedEntry = findEmbeddedVersionEntry(entries);
  add('embedded-version-json', Boolean(embeddedEntry), embeddedEntry ?? 'no embedded version.json found');

  add(
    'embedded-version-name',
    embeddedVersion?.version === expected.versionName,
    `embedded ${embeddedVersion?.version ?? '(none)'} vs expected ${expected.versionName}`,
  );
  add(
    'embedded-version-code',
    embeddedVersion?.versionCode === expected.versionCode,
    `embedded ${embeddedVersion?.versionCode ?? '(none)'} vs expected ${expected.versionCode}`,
  );
  const commitOk = commitMatches(embeddedVersion?.commit, expected.commit)
    && embeddedVersion?.commit !== 'dev';
  add(
    'embedded-commit',
    commitOk,
    expected.commit
      ? `embedded ${embeddedVersion?.commit ?? '(none)'} vs expected ${String(expected.commit).slice(0, 7)}`
      : `embedded ${embeddedVersion?.commit ?? '(none)'}`,
  );

  return { ok: checks.every((check) => check.ok), checks };
}
