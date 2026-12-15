import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const CODE_RE = /^[1-9]\d*$/;
const SHA_RE = /^[0-9a-f]{7,40}$/i;

/**
 * @param {string} content
 * @returns {{ version: string; versionCode: number }}
 */
export function parseVersionProperties(content) {
  /** @type {Map<string, string>} */
  const values = new Map();
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith('!')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    const value = line.slice(eqIndex + 1).trim();
    values.set(key, value);
  }

  const version = values.get('versionName') ?? '';
  const codeRaw = values.get('versionCode') ?? '';

  if (!SEMVER_RE.test(version)) {
    throw new Error(`Invalid or missing versionName in version.properties: "${version}"`);
  }
  if (!CODE_RE.test(codeRaw)) {
    throw new Error(`Invalid or missing versionCode in version.properties: "${codeRaw}"`);
  }

  return {
    version,
    versionCode: Number.parseInt(codeRaw, 10),
  };
}

/**
 * @param {string} [rootDir]
 * @returns {{ version: string; versionCode: number }}
 */
export function readAppVersion(rootDir = process.cwd()) {
  const filePath = join(rootDir, 'version.properties');
  const raw = readFileSync(filePath, 'utf8');
  return parseVersionProperties(raw);
}

/**
 * @param {string} [rootDir]
 * @returns {string}
 */
export function readGitShortSha(rootDir = process.cwd()) {
  // Prefer the actual checked-out HEAD: release flows (Play Store bump)
  // commit *after* dispatch, so GITHUB_SHA can point at the pre-bump
  // commit while the artifact is built from the bump commit. In CI
  // checkouts HEAD equals GITHUB_SHA anyway; the env vars remain the
  // fallback for source trees without git metadata (e.g. tarballs).
  try {
    const sha = execSync('git rev-parse --short=7 HEAD', {
      cwd: rootDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (SHA_RE.test(sha)) return sha.toLowerCase();
  } catch {
    // Fallback when git metadata is unavailable
  }
  const envSha = (process.env.GITHUB_SHA || process.env.CF_PAGES_COMMIT_SHA || '').trim();
  if (SHA_RE.test(envSha)) {
    return envSha.slice(0, 7).toLowerCase();
  }
  return 'dev';
}

/**
 * @param {{ version: string; versionCode: number; commit: string; builtAt?: string }} params
 * @returns {{ version: string; versionCode: number; commit: string; builtAt: string }}
 */
export function buildVersionPayload(params) {
  return {
    version: params.version,
    versionCode: params.versionCode,
    commit: params.commit || 'dev',
    builtAt: params.builtAt ?? new Date().toISOString(),
  };
}
