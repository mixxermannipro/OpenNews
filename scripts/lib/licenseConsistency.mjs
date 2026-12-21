import fs from 'node:fs';
import path from 'node:path';

export const EXPECTED_LICENSE = 'AGPL-3.0-or-later';

/** Bare `AGPL-3.0` without `-or-later` (e.g. followed by `)`, `,`, whitespace or end). */
export function findBareLicenseIds(text) {
  const bare = /AGPL-3\.0(?![\w-])/g;
  const found = [];
  for (const match of text.matchAll(bare)) {
    found.push({ index: match.index, snippet: text.slice(match.index, match.index + 24) });
  }
  return found;
}

function readJson(root, rel) {
  return JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
}

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

/**
 * Collect every license-consistency check. Each entry is
 * `{ name, ok, detail }`; ok=false means the check must fail CI.
 */
export function collectLicenseChecks(root) {
  const checks = [];
  const add = (name, ok, detail) => checks.push({ name, ok: Boolean(ok), detail });

  const rootPkg = readJson(root, 'package.json');
  add('package.json license', rootPkg.license === EXPECTED_LICENSE, `license=${rootPkg.license ?? '(missing)'}`);

  const websitePkg = readJson(root, 'apps/website/package.json');
  add('apps/website/package.json license', websitePkg.license === EXPECTED_LICENSE, `license=${websitePkg.license ?? '(missing)'}`);

  const reuseToml = fs.readFileSync(path.join(root, 'REUSE.toml'), 'utf8');
  const reuseId = reuseToml.match(/SPDX-License-Identifier\s*=\s*"([^"]+)"/)?.[1];
  add('REUSE.toml default identifier', reuseId === EXPECTED_LICENSE, `first identifier=${reuseId ?? '(missing)'}`);

  const licenseHead = fs.readFileSync(path.join(root, 'LICENSE'), 'utf8').slice(0, 400);
  add(
    'LICENSE head',
    licenseHead.includes('GNU AFFERO GENERAL PUBLIC LICENSE') && licenseHead.includes('Version 3'),
    'LICENSE must start with the GNU Affero GPL v3 text',
  );
  const orLaterTextPath = path.join(root, 'LICENSES', 'AGPL-3.0-or-later.txt');
  add('LICENSES/AGPL-3.0-or-later.txt exists', fs.existsSync(orLaterTextPath), orLaterTextPath);

  const localesDir = path.join(root, 'src/lib/i18n/locales');
  const localeFiles = fs.existsSync(localesDir)
    ? fs.readdirSync(localesDir).filter((f) => f.endsWith('.ts') && f !== 'types.ts').sort()
    : [];
  add('i18n locale files found', localeFiles.length > 0, localeFiles.join(', '));
  for (const file of localeFiles) {
    const text = fs.readFileSync(path.join(localesDir, file), 'utf8');
    const value = text.match(/settingsAboutLicense:\s*'([^']*)'/)?.[1];
    add(
      `i18n ${file} settingsAboutLicense`,
      typeof value === 'string' && value.includes(`(${EXPECTED_LICENSE})`),
      `settingsAboutLicense=${value ?? '(missing)'}`,
    );
  }

  const productData = fs.readFileSync(path.join(root, 'apps/website/src/content/productData.ts'), 'utf8');
  add(
    'website productData license constant',
    productData.includes(`'${EXPECTED_LICENSE}'`),
    'productData.ts must keep the AGPL-3.0-or-later fallback next to the package.json license read',
  );

  const scanDirs = [
    path.join(root, 'src'),
    path.join(root, 'apps/website/src'),
  ];
  const bareHits = [];
  for (const dir of scanDirs) {
    for (const file of walk(dir)) {
      // Test fixtures may legitimately quote the bare identifier to prove detection.
      if (file.includes('licenseConsistency')) continue;
      const text = fs.readFileSync(file, 'utf8');
      for (const hit of findBareLicenseIds(text)) {
        bareHits.push(`${path.relative(root, file)} @${hit.index}: ${hit.snippet.trim()}`);
      }
    }
  }
  add('no bare AGPL-3.0 in src/ and apps/website/src/', bareHits.length === 0, bareHits.join('; ') || 'none');

  const storeText = fs.readFileSync(path.join(root, 'docs/store/play-store-listing.md'), 'utf8');
  add(
    'store texts carry the canonical license wording',
    storeText.includes('Open Source (AGPL-3.0-or-later)') && storeText.includes('open source (AGPL-3.0-or-later)'),
    'docs/store/play-store-listing.md (DE + EN)',
  );

  const llmsPath = path.join(root, 'apps/website/public/llms.txt');
  const llms = fs.existsSync(llmsPath) ? fs.readFileSync(llmsPath, 'utf8') : '';
  add('apps/website/public/llms.txt names the license', llms.includes(EXPECTED_LICENSE), llms ? 'contains AGPL-3.0-or-later' : 'missing');

  const noticesPath = path.join(root, 'THIRD_PARTY_NOTICES.md');
  const notices = fs.existsSync(noticesPath) ? fs.readFileSync(noticesPath, 'utf8') : '';
  add(
    'THIRD_PARTY_NOTICES.md present and names the project license',
    notices.includes(EXPECTED_LICENSE),
    notices ? 'contains AGPL-3.0-or-later' : 'file missing or without AGPL-3.0-or-later',
  );

  return checks;
}

export function runLicenseChecks(root) {
  const checks = collectLicenseChecks(root);
  const failed = checks.filter((c) => !c.ok);
  return { checks, failed };
}
