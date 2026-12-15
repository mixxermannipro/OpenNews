import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const searchDirs = [path.join(root, 'src', 'lib'), path.join(root, 'src', 'hooks')];
const testFiles = [];

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (entry.isFile() && entry.name.endsWith('.test.ts')) {
      testFiles.push(path.relative(root, full));
    }
  }
}

for (const dir of searchDirs) walk(dir);
testFiles.sort();

// Script unit tests (plain .mjs next to the scripts they cover).
const scriptTestFiles = [];
const scriptsLib = path.join(root, 'scripts', 'lib');
if (fs.existsSync(scriptsLib)) {
  for (const entry of fs.readdirSync(scriptsLib)) {
    if (entry.endsWith('.test.mjs')) scriptTestFiles.push(path.relative(root, path.join(scriptsLib, entry)));
  }
}
scriptTestFiles.sort();

const extraArgs = process.argv.slice(2);
const nodeArgs = ['--import', 'tsx', ...extraArgs, '--test', ...testFiles, ...scriptTestFiles];
const result = spawnSync(process.execPath, nodeArgs, { cwd: root, stdio: 'inherit' });
process.exit(result.status ?? 1);
