import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const skippedDirs = new Set([
  '.git',
  'node_modules',
  'dist',
  'dist-pages',
  'android',
  'build',
  'coverage',
  'test-results',
  'playwright-report',
  'ai-studio',
]);

const markdownFiles = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') && entry.name !== '.github') continue;
    if (skippedDirs.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      markdownFiles.push(full);
    }
  }
}

walk(root);

const linkRe = /\]\(([^)\s]+)\)/g;
const missing = [];

for (const file of markdownFiles) {
  const relFile = path.relative(root, file);
  const text = fs.readFileSync(file, 'utf8');
  for (const match of text.matchAll(linkRe)) {
    const raw = match[1];
    if (/^(https?:|mailto:|tel:|data:|#)/i.test(raw)) continue;
    const target = raw.split('#')[0].replace(/^<|>$/g, '');
    if (!target) continue;

    const resolved = target.startsWith('/')
      ? path.join(root, target.slice(1))
      : path.resolve(path.dirname(file), decodeURIComponent(target));

    if (!fs.existsSync(resolved)) {
      missing.push(`${relFile}: ${raw}`);
    }
  }
}

if (missing.length > 0) {
  console.error(`Broken local Markdown links (${missing.length}):`);
  for (const entry of missing) console.error(`  - ${entry}`);
  process.exit(1);
}

console.log(`Docs links OK: ${markdownFiles.length} Markdown files checked.`);
