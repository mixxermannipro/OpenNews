#!/usr/bin/env node
/**
 * Verifies a built Android bundle against the intended release BEFORE it
 * is published: filename code, embedded web version.json (versionName,
 * versionCode, commit) and bundle structure.
 *
 * Usage:
 *   node scripts/verify-android-artifact.mjs --file <aab>
 *     [--version-name X.Y.Z] [--version-code N] [--commit <sha>]
 *
 * Defaults come from version.properties and the current git HEAD.
 * Exit code 1 on any mismatch, 2 on usage/tooling problems.
 * Non-publishing: it only reads the artifact.
 */
import { execFileSync } from 'node:child_process';
import { readAppVersion, readGitShortSha } from './lib/appVersion.mjs';
import { evaluateAndroidArtifact, findEmbeddedVersionEntry } from './lib/verifyAndroidArtifact.mjs';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const eq = key.indexOf('=');
      if (eq >= 0) args[key.slice(0, eq)] = key.slice(eq + 1);
      else args[key] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
    }
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const file = args.file;
if (!file) {
  console.error('Usage: node scripts/verify-android-artifact.mjs --file <aab> [--version-name X] [--version-code N] [--commit SHA]');
  process.exit(2);
}

const { version, versionCode } = readAppVersion(process.cwd());
const expected = {
  versionName: args['version-name'] || version,
  versionCode: args['version-code'] ? Number(args['version-code']) : versionCode,
  commit: args.commit || readGitShortSha(process.cwd()),
};
if (!Number.isInteger(expected.versionCode) || expected.versionCode <= 0) {
  console.error(`Invalid expected versionCode: ${args['version-code']}`);
  process.exit(2);
}

let entries;
let embeddedVersion = null;
try {
  entries = execFileSync('unzip', ['-Z1', file], { encoding: 'utf8' }).trim().split('\n').filter(Boolean);
  const embeddedEntry = findEmbeddedVersionEntry(entries);
  if (embeddedEntry) {
    const raw = execFileSync('unzip', ['-p', file, embeddedEntry], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
    embeddedVersion = JSON.parse(raw);
  }
} catch (error) {
  console.error(`Cannot read artifact ${file} (is 'unzip' installed and the file a valid zip/AAB?): ${error instanceof Error ? error.message : error}`);
  process.exit(2);
}

const { ok, checks } = evaluateAndroidArtifact({
  fileName: file.split(/[\\/]/).pop(),
  entries,
  embeddedVersion,
  expected,
});

console.log(`Android artifact identity: ${file}`);
console.log(`Expected: versionName=${expected.versionName} versionCode=${expected.versionCode} commit=${String(expected.commit).slice(0, 7)}`);
for (const check of checks) {
  console.log(`${check.ok ? 'PASS' : 'FAIL'}  ${check.name}: ${check.detail}`);
}
if (!ok) {
  console.error('Artifact does NOT match the intended release — refusing to publish.');
  process.exit(1);
}
console.log('Artifact matches the intended release.');
