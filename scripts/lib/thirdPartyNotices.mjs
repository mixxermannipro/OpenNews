/**
 * AGPL-3.0-or-later compatibility allowlist for production dependencies.
 * Only permissive licenses that can be combined into an AGPL work without
 * additional obligations are accepted here. Anything else (copyleft with
 * incompatible terms, proprietary, unknown or UNLICENSED) fails the check
 * and must be replaced or documented as a risk in docs/licensing.md.
 */
export const AGPL_COMPATIBLE_LICENSES = new Set([
  '0BSD',
  'Apache-2.0',
  'BlueOak-1.0.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'ISC',
  'MIT',
  'MIT-0',
]);

export function isAgplCompatibleLicense(license) {
  if (typeof license !== 'string') return false;
  // SPDX expressions such as "(MIT OR Apache-2.0)" are accepted when every
  // alternative is allowlisted.
  const ids = license.replace(/[()]/g, ' ').split(/\s+(?:OR|AND)\s+/).map((s) => s.trim()).filter(Boolean);
  return ids.length > 0 && ids.every((id) => AGPL_COMPATIBLE_LICENSES.has(id));
}

function packageNameFromLockPath(lockPath) {
  const marker = 'node_modules/';
  const index = lockPath.lastIndexOf(marker);
  if (index === -1) return null;
  return lockPath.slice(index + marker.length);
}

/**
 * Extract the production packages from a package-lock.json (lockfile v3):
 * entries that are not dev-only, excluding the root project itself ("").
 * Returns deduplicated { name, version, license } sorted by name/version.
 */
export function parseLockPackages(lock) {
  const byKey = new Map();
  for (const [lockPath, info] of Object.entries(lock.packages ?? {})) {
    if (!lockPath || info.dev) continue;
    const name = packageNameFromLockPath(lockPath);
    if (!name) continue;
    const license = typeof info.license === 'string' && info.license.trim()
      ? info.license.trim()
      : 'UNKNOWN';
    const key = `${name}@${info.version ?? ''}`;
    byKey.set(key, { name, version: info.version ?? '', license });
  }
  return [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));
}

export function findIncompatible(packages) {
  return packages.filter((p) => !isAgplCompatibleLicense(p.license));
}

const STATIC_SECTIONS = `## Schriften (Fonts)

Die Website-Schriften liegen unter \`apps/website/public/fonts/\` und stehen
unter der SIL Open Font License 1.1 (OFL-1.1):

- \`schibsted-grotesk-latin.woff2\` — Schibsted Grotesk, Lizenztext
  \`OFL-SchibstedGrotesk.txt\`
- \`source-serif-4-latin.woff2\`, \`source-serif-4-italic-latin.woff2\` —
  Source Serif 4, Lizenztext \`OFL-SourceSerif4.txt\`

## Marken, Sender- und Verlagslogos, Screenshots

Name und Logo von OpenNews sowie die App-Icons sind Marken bzw. Kennzeichen
von Manuel Blasaditsch und **nicht** unter der AGPL-3.0-or-later mitlizenziert
(siehe \`TRADEMARKS.md\` und \`LICENSES/LicenseRef-OpenNewsTrademarks.txt\`).

Sender- und Verlagslogos (\`public/source-icons/\`), App-Screenshots und
Store-Grafiken mit Verlagssymbolen gehören den jeweiligen Rechteinhabern
(\`LICENSES/LicenseRef-ThirdPartyContent.txt\`). Sie werden nur zur sachlichen
Wiedererkennung der gewählten Quelle bzw. zur Darstellung der App gezeigt.

## Native Android-Abhängigkeiten

Der Android-Build lädt zusätzlich native Bibliotheken über Gradle (siehe
\`native/android/sync-plugins.sh\`):

- Apache-2.0: AndroidX Media3, Guava — AGPL-kompatibel.
- Google ML Kit (Übersetzung und Zusammenfassung) und Firebase Messaging:
  Diese Google-SDKs stehen unter den Google-Geschäftsbedingungen und sind
  **keine** Open-Source-Lizenzen. Sie werden nur als Binär-Abhängigkeit
  eingebunden (Firebase ohne Projektkonfiguration und mit deaktivierter
  Auto-Initialisierung/Datensammlung, siehe \`docs/platform/android-release.md\`).
  Das ist ein dokumentiertes Kompatibilitätsrisiko: Vor einer Weitergabe,
  die über den Betrieb der eigenen App hinausgeht, muss die Vereinbarkeit
  mit den Google-Bedingungen gesondert geprüft werden
  (siehe \`docs/licensing.md\`).

## Erzeugung und Prüfung

Diese Datei wird aus \`package-lock.json\` und
\`apps/website/package-lock.json\` erzeugt:

\`\`\`sh
npm run notices:generate   # Datei neu erzeugen
npm run notices:check      # nur prüfen, ob die Datei zum Stand passt
\`\`\`

\`notices:check\` schlägt fehl, wenn ein Produktions-Paket eine unbekannte,
\`UNLICENSED\`- oder nicht AGPL-kompatible Lizenz hat oder wenn diese Datei
nicht mehr zum Lockfile passt.
`;

export function renderThirdPartyNotices(packages) {
  const counts = new Map();
  for (const p of packages) counts.set(p.license, (counts.get(p.license) ?? 0) + 1);
  const summary = [...counts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([license, count]) => `- ${license}: ${count}`)
    .join('\n');

  const rows = packages
    .map((p) => `| \`${p.name}\` | ${p.version} | ${p.license} |`)
    .join('\n');

  return `# Drittlizenzen (Third-Party Notices)

OpenNews selbst steht unter der **AGPL-3.0-or-later** ([LICENSE](LICENSE)).
Die folgenden Produktions-Abhängigkeiten behalten ihre jeweiligen
(AGPL-kompatiblen, permissiven) Lizenzen. Copyright-Hinweise verbleiben bei
den jeweiligen Rechteinhabern; die vollständigen Lizenztexte liegen bei den
Paketen (npm) bzw. in \`LICENSES/\` und \`apps/website/public/fonts/\`.

Zusammenfassung nach Lizenz (${packages.length} Pakete):

${summary}

| Paket | Version | Lizenz |
| --- | --- | --- |
${rows}

${STATIC_SECTIONS}`;
}
