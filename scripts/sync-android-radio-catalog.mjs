import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NEWS_UPDATE_AUDIO_SOURCE_IDS, RADIO_STATIONS } from '../src/lib/audio/radioCatalog.ts';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const JAVA_PATH = join(ROOT, 'native', 'android', 'AutoAudioCatalog.java');

function javaString(value) {
  return JSON.stringify(String(value));
}

function buildKeywords(station) {
  const seen = new Set();
  const parts = [];
  for (const raw of [...station.keywords, ...(station.aliases ?? [])]) {
    const clean = String(raw).trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    parts.push(clean);
  }
  return parts.join(' ');
}

function renderNewsUpdateArray() {
  const entries = NEWS_UPDATE_AUDIO_SOURCE_IDS.map(id => `        ${javaString(id)}`).join(',\n');
  return `    static final List<String> NEWS_UPDATE_SOURCE_IDS = Collections.unmodifiableList(Arrays.asList(\n${entries}\n    ));`;
}

function renderStationsArray() {
  const lines = RADIO_STATIONS.map(station => {
    const newsCategory = station.category === 'news' || station.category === 'international';
    const musicCategory = station.category === 'music';
    const keywords = buildKeywords(station);
    return (
      `        new RadioSpec(${javaString(station.id)}, ${javaString(station.name)}, ` +
      `${javaString(station.subtitle)}, ${javaString(station.streamUrl)}, ` +
      `${javaString(station.language)}, ${javaString(station.region)}, ` +
      `${javaString(station.shortCode)}, ${javaString(station.accentColor)}, ` +
      `${newsCategory}, ${musicCategory}, ${javaString(keywords)})`
    );
  });
  return `    static final List<RadioSpec> RADIO_STATIONS = Collections.unmodifiableList(Arrays.asList(\n${lines.join(',\n')}\n    ));`;
}

export function generateAutoAudioCatalogJava(existingSource) {
  const radioRe = /    static final List<RadioSpec> RADIO_STATIONS = Collections\.unmodifiableList\(Arrays\.asList\([\s\S]*?\n    \)\);/;
  if (!radioRe.test(existingSource)) {
    throw new Error('Could not locate RADIO_STATIONS block in native/android/AutoAudioCatalog.java');
  }
  let next = existingSource.replace(radioRe, renderStationsArray());

  const updatesBlockRe = /    static final List<String> NEWS_UPDATE_SOURCE_IDS = Collections\.unmodifiableList\(Arrays\.asList\([\s\S]*?\n    \)\);/;
  if (updatesBlockRe.test(next)) {
    next = next.replace(updatesBlockRe, renderNewsUpdateArray());
  }
  return next;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const checkOnly = process.argv.includes('--check');
  const current = readFileSync(JAVA_PATH, 'utf8');
  const generated = generateAutoAudioCatalogJava(current);
  if (checkOnly) {
    if (current !== generated) {
      console.error('native/android/AutoAudioCatalog.java is out of sync with src/lib/audio/radioCatalog.ts. Run: npm run radio:sync-android');
      process.exit(1);
    }
    console.log(`AutoAudioCatalog.java is in sync (${RADIO_STATIONS.length} stations).`);
  } else {
    writeFileSync(JAVA_PATH, generated);
    console.log(`Synced ${RADIO_STATIONS.length} stations into native/android/AutoAudioCatalog.java`);
  }
}
