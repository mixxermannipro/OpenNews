import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/**
 * DCO check for pull requests: every non-merge commit in the PR must carry
 * a `Signed-off-by: Name <email>` trailer (from `git commit -s`).
 * Bots and the repository owner are exempt. See CONTRIBUTING.md.
 */
export const REPO_OWNER_NAME = 'mixxermannipro';
const BOT_NAME_RE = /\[bot\]|^dependabot|^renovate|^github-actions/i;

export function isExemptAuthor({ authorName = '', authorEmail = '' }) {
  const name = authorName.trim();
  const email = authorEmail.trim().toLowerCase();
  if (BOT_NAME_RE.test(name)) return true;
  if (email.endsWith('[bot]@users.noreply.github.com')) return true;
  // Repository owner: GitHub noreply address of the owner account, or the
  // owner's login as author name.
  if (name.toLowerCase() === REPO_OWNER_NAME) return true;
  if (email === 'mixxermannipro@users.noreply.github.com') return true;
  if (/^\d+\+mixxermannipro@users\.noreply\.github\.com$/.test(email)) return true;
  return false;
}

export function hasSignedOff(body = '') {
  return /^Signed-off-by:\s+.+\s+<[^<>\s]+@[^<>\s]+>$/m.test(body);
}

/**
 * Parse `git log --format=%H%x1f%an%x1f%ae%x1f%b%x1e` output into commits.
 */
export function parseCommits(raw) {
  return raw
    .split('\x1e')
    .map((record) => record.trim())
    .filter(Boolean)
    .map((record) => {
      const [sha = '', authorName = '', authorEmail = '', ...bodyParts] = record.split('\x1f');
      return { sha: sha.trim(), authorName: authorName.trim(), authorEmail: authorEmail.trim(), body: bodyParts.join('\x1f') };
    });
}

export function findMissingSignedOff(commits) {
  return commits.filter((c) => !isExemptAuthor(c) && !hasSignedOff(c.body));
}

function main() {
  const base = process.env.DCO_BASE_SHA ?? '';
  const head = process.env.DCO_HEAD_SHA ?? '';
  if (!/^[a-f0-9]{40}$/.test(base) || !/^[a-f0-9]{40}$/.test(head)) {
    console.error('DCO_BASE_SHA and DCO_HEAD_SHA must be 40-digit SHAs.');
    process.exit(2);
  }
  const raw = execFileSync(
    'git',
    ['log', '--no-merges', '--format=%H%x1f%an%x1f%ae%x1f%b%x1e', `${base}..${head}`],
    { encoding: 'utf8' },
  );
  const commits = parseCommits(raw);
  const missing = findMissingSignedOff(commits);
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;

  if (missing.length > 0) {
    const lines = [
      '## DCO check failed',
      '',
      'The following commits have no `Signed-off-by` trailer. '
        + 'Please amend them with `git commit --amend -s` (or rebase with `--signoff`) and force-push your own PR branch:',
      '',
      ...missing.map((c) => `- \`${c.sha.slice(0, 12)}\` ${c.authorName} <${c.authorEmail}>`),
      '',
    ];
    for (const line of lines) console.log(line);
    if (summaryPath) appendFileSync(summaryPath, `${lines.join('\n')}\n`);
    process.exit(1);
  }
  const msg = `DCO check ok (${commits.length} commits, Signed-off-by present or exempt).`;
  console.log(msg);
  if (summaryPath) appendFileSync(summaryPath, `${msg}\n`);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main();
}
