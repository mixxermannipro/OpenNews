import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Runs `reuse lint --json` and fails on every finding except the one
 * documented historical exception: LICENSES/Apache-2.0.txt is retained
 * verbatim as evidence of the pre-AGPL history (see docs/licensing.md),
 * and no current file uses Apache-2.0, so REUSE reports it as unused.
 * Any other unused, missing or invalid license fails the check.
 */
export const ALLOWED_UNUSED_LICENSES = ['Apache-2.0'];

export function evaluateReuseReport(report) {
  // `reuse lint --json` nests the findings under `non_compliant` (lists).
  const nc = report.non_compliant ?? report;
  const problems = [];
  const unused = nc.unused_licenses ?? [];
  const unexpectedUnused = unused.filter((lic) => !ALLOWED_UNUSED_LICENSES.includes(lic));
  if (unexpectedUnused.length > 0) {
    problems.push(`unexpected unused licenses: ${unexpectedUnused.join(', ')}`);
  }
  for (const [field, label] of [
    ['missing_licenses', 'missing licenses'],
    ['bad_licenses', 'bad licenses'],
    ['deprecated_licenses', 'deprecated licenses'],
    ['licenses_without_extension', 'licenses without extension'],
    ['read_errors', 'read errors'],
    ['missing_copyright_info', 'files without copyright information'],
    ['missing_licensing_info', 'files without license information'],
  ]) {
    const value = nc[field] ?? [];
    const count = Array.isArray(value) ? value.length : Object.keys(value).length;
    if (count > 0) problems.push(`${label}: ${count}`);
  }
  return problems;
}

export function allowedUnusedLicenses(report) {
  const unused = report.non_compliant?.unused_licenses ?? [];
  return unused.filter((lic) => ALLOWED_UNUSED_LICENSES.includes(lic));
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  const result = spawnSync('reuse', ['lint', '--json'], { encoding: 'utf8' });
  if (result.error) {
    console.error('reuse is not installed or not on PATH. Install it with: python3 -m pip install reuse');
    process.exit(2);
  }
  let report;
  try {
    report = JSON.parse(result.stdout);
  } catch {
    console.error('Could not parse `reuse lint --json` output:');
    console.error(result.stdout?.slice(0, 2000) ?? '');
    console.error(result.stderr?.slice(0, 2000) ?? '');
    process.exit(2);
  }
  const problems = evaluateReuseReport(report);
  const allowed = allowedUnusedLicenses(report);
  if (allowed.length > 0) {
    console.log(`Documented REUSE exception (historical license text, see docs/licensing.md): unused ${allowed.join(', ')}`);
  }
  if (problems.length > 0) {
    console.error(`REUSE lint found problems:\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  console.log('REUSE lint ok (with the documented Apache-2.0 historical exception).');
}
