import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  findIncompatible,
  parseLockPackages,
  renderThirdPartyNotices,
} from './lib/thirdPartyNotices.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const checkOnly = process.argv.includes('--check');

function loadPackages() {
  const seen = new Map();
  for (const rel of ['package-lock.json', 'apps/website/package-lock.json']) {
    const lock = JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
    for (const pkg of parseLockPackages(lock)) {
      const key = `${pkg.name}@${pkg.version}`;
      const existing = seen.get(key);
      if (existing && existing.license !== pkg.license) {
        throw new Error(`Conflicting licenses for ${key}: ${existing.license} vs ${pkg.license}`);
      }
      seen.set(key, pkg);
    }
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));
}

const packages = loadPackages();
const incompatible = findIncompatible(packages);
if (incompatible.length > 0) {
  console.error('Production packages without an AGPL-compatible license:');
  for (const pkg of incompatible) console.error(`- ${pkg.name}@${pkg.version}: ${pkg.license}`);
  console.error('Replace them or document the risk in docs/licensing.md.');
  process.exit(1);
}

const rendered = renderThirdPartyNotices(packages);
const target = path.join(root, 'THIRD_PARTY_NOTICES.md');

if (checkOnly) {
  const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
  if (current !== rendered) {
    console.error('THIRD_PARTY_NOTICES.md is out of date. Run: npm run notices:generate');
    process.exit(1);
  }
  console.log(`THIRD_PARTY_NOTICES.md is up to date (${packages.length} production packages).`);
} else {
  fs.writeFileSync(target, rendered);
  console.log(`Wrote THIRD_PARTY_NOTICES.md (${packages.length} production packages).`);
}
