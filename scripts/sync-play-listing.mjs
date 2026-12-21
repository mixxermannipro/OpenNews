import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JWT } from 'google-auth-library';
import { describeListingDiff, listingMatches, parseStoreListing } from './lib/playListing.mjs';

/**
 * Sync the Google Play store listing (de-DE, en-US) from
 * docs/store/play-store-listing.md via the Play Developer API.
 *
 * Auth: PLAY_SERVICE_ACCOUNT_JSON env var (raw service-account JSON).
 * In CI this comes from the repository secret of the same name and is
 * never printed. Locally the script refuses to run without it.
 *
 * Modes:
 *   (default)   update only languages that differ, then commit the edit
 *   --check     read-only: exit 1 if the live listing differs from the repo
 *   --dry-run   no API calls at all: print the parsed texts and lengths
 */
const PACKAGE_NAME = 'io.opennews.app';
const API_BASE = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.argv.includes('--check') ? 'check' : process.argv.includes('--dry-run') ? 'dry' : 'sync';

const markdown = fs.readFileSync(path.join(root, 'docs/store/play-store-listing.md'), 'utf8');
const desired = parseStoreListing(markdown);

if (mode === 'dry') {
  for (const [lang, entry] of Object.entries(desired)) {
    console.log(`${lang}: short=${[...entry.shortDescription].length} chars, full=${[...entry.fullDescription].length} chars`);
  }
  console.log('Dry run ok (no API calls).');
  process.exit(0);
}

const rawCredentials = process.env.PLAY_SERVICE_ACCOUNT_JSON;
if (!rawCredentials) {
  console.error('PLAY_SERVICE_ACCOUNT_JSON is not set. Run via the "Play Store Listing" workflow or set it locally.');
  process.exit(2);
}
const credentials = JSON.parse(rawCredentials);
const auth = new JWT({
  email: credentials.client_email,
  // Secrets pasted from a JSON file sometimes carry literal \n sequences.
  key: credentials.private_key.replace(/\\n/g, '\n'),
  scopes: ['https://www.googleapis.com/auth/androidpublisher'],
});
await auth.authorize();
const { token } = await auth.getAccessToken();
if (!token) {
  console.error('No access token returned by Google auth.');
  process.exit(2);
}

async function api(method, urlPath, body) {
  const response = await fetch(`${API_BASE}/${PACKAGE_NAME}${urlPath}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${method} ${urlPath} failed (${response.status}): ${text.slice(0, 500)}`);
  }
  return text ? JSON.parse(text) : {};
}

// Listings are read inside an edit: apps that only exist in a testing
// track may not expose a default listing outside an edit (404), while the
// edit context carries the current listing state. The edit is deleted
// again unless it is committed, so checking changes nothing.
const edit = await api('POST', '/edits', {});
const editId = edit.id;

async function getListing(language) {
  try {
    return await api('GET', `/edits/${editId}/listings/${language}`);
  } catch (error) {
    // A language without a listing yet behaves like "differs".
    if (String(error.message).includes('(404)')) return undefined;
    throw error;
  }
}

const remotes = {};
let drift = false;
for (const [lang, entry] of Object.entries(desired)) {
  const remote = await getListing(lang);
  remotes[lang] = remote;
  const matches = listingMatches(remote, entry);
  console.log(`${lang}: ${matches ? 'matches repo' : `differs from repo (${describeListingDiff(remote, entry)})`}`);
  if (!matches) drift = true;
}

if (mode === 'check') {
  await api('DELETE', `/edits/${editId}`);
  console.log('Check edit discarded (nothing was changed).');
  process.exit(drift ? 1 : 0);
}
if (!drift) {
  await api('DELETE', `/edits/${editId}`);
  console.log('Nothing to update.');
  process.exit(0);
}

try {
  for (const [lang, entry] of Object.entries(desired)) {
    if (listingMatches(remotes[lang], entry)) continue;
    await api('PUT', `/edits/${editId}/listings/${lang}`, entry);
    console.log(`${lang}: updated in edit ${editId}`);
  }
  await api('POST', `/edits/${editId}:commit`, {});
  console.log('Edit committed. Google may still review listing changes before they become visible.');
} catch (error) {
  console.error(`Update failed; edit ${editId} was not committed: ${error.message}`);
  process.exit(1);
}
