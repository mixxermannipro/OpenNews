import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const full = { app: true, website: true, pages: true };
const rootDocs = new Set([
  'AGENTS.md', 'CHANGELOG.md', 'CODE_OF_CONDUCT.md', 'CONTRIBUTING.md', 'DESIGN.md',
  'PRODUCT.md', 'README.md', 'SECURITY.md', 'TRADEMARKS.md',
]);

export function scopesForPaths(paths) {
  if (!paths.length) return full;
  let app = false;
  let website = false;
  for (const path of paths) {
    if (rootDocs.has(path) || (path.startsWith('docs/') && path.endsWith('.md')) || path === 'apps/website/README.md') {
      continue;
    }
    if (path.startsWith('apps/website/')) {
      website = true;
    } else if (/^(src|functions|public|e2e)\//.test(path) ||
      ['server.ts', 'index.html', 'playwright.config.ts', 'vitest.config.ts', 'tsconfig.json', 'biome.json'].includes(path)) {
      app = true;
    } else {
      // Shared build inputs, workflow/toolchain changes, and unfamiliar paths are never skipped.
      return full;
    }
  }
  return { app, website, pages: app || website };
}

export function getScope(eventName, event, diff = execFileSync) {
  if (eventName === 'workflow_dispatch') return full;
  const range = eventName === 'pull_request' ? [event.pull_request?.base?.sha, event.pull_request?.head?.sha]
    : eventName === 'push' ? [event.before, event.after]
      : [];
  if (range.length !== 2 || !range.every(sha => typeof sha === 'string' && /^[a-f0-9]{40}$/.test(sha) && !/^0+$/.test(sha))) {
    return full;
  }
  try {
    // Use all paths, not the truncated workflow trigger file list. Renames count as removal + addition.
    const paths = diff('git', ['diff', '--no-ext-diff', '--name-only', '-z', '--no-renames',
      ...(eventName === 'pull_request' ? [`${range[0]}...${range[1]}`] : range), '--'],
    { encoding: 'utf8' }).split('\0').filter(Boolean);
    return scopesForPaths(paths);
  } catch {
    return full;
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  let scope = full;
  try {
    scope = getScope(process.env.GITHUB_EVENT_NAME, JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')));
  } catch {
    // An unreadable event must never silently bypass a check.
  }
  appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(scope).map(([name, enabled]) => `${name}=${enabled}\n`).join(''));
  console.log('CI scope:', scope);
}
