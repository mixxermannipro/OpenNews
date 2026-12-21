import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runLicenseChecks } from './lib/licenseConsistency.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { checks, failed } = runLicenseChecks(root);

for (const check of checks) {
  console.log(`${check.ok ? 'ok' : 'FAIL'}  ${check.name} — ${check.detail}`);
}
if (failed.length > 0) {
  console.error(`\nLicense consistency failed (${failed.length} check${failed.length === 1 ? '' : 's'}).`);
  process.exit(1);
}
console.log(`\nLicense consistency ok (${checks.length} checks).`);
