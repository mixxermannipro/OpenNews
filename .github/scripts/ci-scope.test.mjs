import assert from 'node:assert/strict';
import test from 'node:test';
import { getScope, scopesForPaths } from './ci-scope.mjs';

const all = { app: true, website: true, pages: true };
const app = { app: true, website: false, pages: true };
const website = { app: false, website: true, pages: true };
const docs = { app: false, website: false, pages: false };
const base = 'a'.repeat(40);
const head = 'b'.repeat(40);

test('isolates documentation, app/functions and product site', () => {
  assert.deepEqual(scopesForPaths(['README.md', 'docs/operations/help.md', 'apps/website/README.md']), docs);
  assert.deepEqual(scopesForPaths(['src/App.tsx', 'functions/api/[[path]].ts', 'public/sw-breaking.js']), app);
  assert.deepEqual(scopesForPaths(['apps/website/src/Page.tsx', 'apps/website/package-lock.json']), website);
  assert.deepEqual(scopesForPaths(['public/sw-breaking.js', 'apps/website/public/_headers']), all);
});

test('shared, unknown and potentially test-sensitive paths run all', () => {
  for (const path of ['version.properties', 'scripts/build-pages.mjs', 'package.json', 'package-lock.json',
    'vite.config.ts', '.npmrc', '.nvmrc', 'wrangler.toml.example', 'docs/design/images/icon-preview-sheet.png',
    '.github/workflows/web-ci.yml', 'unknown']) assert.deepEqual(scopesForPaths([path]), all, path);
});

test('PR uses merge-base diff; push uses entire before/after range', () => {
  const checkDiff = (expectedRange, output) => (command, args) => {
    assert.equal(command, 'git');
    assert.deepEqual(args, ['diff', '--no-ext-diff', '--name-only', '-z', '--no-renames', ...expectedRange, '--']);
    return output;
  };
  assert.deepEqual(getScope('pull_request', { pull_request: { base: { sha: base }, head: { sha: head } } },
    checkDiff([`${base}...${head}`], 'src/App.tsx\0')), app);
  assert.deepEqual(getScope('push', { before: base, after: head },
    checkDiff([base, head], 'docs/old path.md\0apps/website/public/new path.txt\0')), website);
});

test('manual, missing range/history and empty comparisons fail open', () => {
  assert.deepEqual(getScope('workflow_dispatch', {}), all);
  assert.deepEqual(getScope('push', { before: '0'.repeat(40), after: head }), all);
  assert.deepEqual(getScope('pull_request', {}, () => 'README.md\0'), all);
  assert.deepEqual(getScope('push', { before: base, after: head }, () => { throw new Error('missing commit'); }), all);
  assert.deepEqual(getScope('push', { before: base, after: head }, () => ''), all);
});
