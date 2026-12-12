import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PERMISSIONS = [
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
  'android.permission.WAKE_LOCK',
  'android.permission.ACCESS_NETWORK_STATE',
  // Nur zum Scannen des Sync-QR-Codes (Issue #273); die App fragt die Kamera erst beim Scannen an
  'android.permission.CAMERA',
];

const REQUIRED_COMPONENTS = [
  'AutoArtworkProvider',
  'OpenNewsAutoMediaService',
  'NotificationActionReceiver',
  'WidgetRefreshService',
];

function stripMarkedBlock(xml, name) {
  const re = new RegExp(
    `\\n?[ \\t]*<!--\\s*OPENNEWS:${name}:start\\s*-->[\\s\\S]*?<!--\\s*OPENNEWS:${name}:end\\s*-->[ \\t]*\\n?`,
    'g',
  );
  return xml.replace(re, '\n');
}

function stripLegacyBlocks(xml) {
  let out = xml;
  // Legacy unmarked briefing blocks
  out = out.replace(/\s*<receiver\s+android:name="\.DailyBriefing(?:\$Receiver|Receiver)"[\s\S]*?<\/receiver>/g, '');
  // Legacy unmarked push blocks
  out = out.replace(/\s*<meta-data\s+android:name="firebase_messaging_auto_init_enabled"[\s\S]*?\/>/g, '');
  out = out.replace(/\s*<service\s+android:name="\.NewsMessagingService"[\s\S]*?<\/service>/g, '');
  out = out.replace(/\s*<service\s+android:name="\.NewsPushMonitorService"[\s\S]*?\/>/g, '');
  out = out.replace(/\s*<receiver\s+android:name="\.NotificationActionReceiver"[\s\S]*?\/>/g, '');
  // Legacy unmarked widget blocks
  out = out.replace(/\s*<activity\s+android:name="\.WidgetSettingsActivity"[\s\S]*?<\/activity>/g, '');
  out = out.replace(/\s*<receiver\s+android:name="\.OpenNewsWidget"[\s\S]*?<\/receiver>/g, '');
  out = out.replace(/\s*<service\s+android:name="\.WidgetFeedService"[\s\S]*?\/>/g, '');
  out = out.replace(/\s*<service\s+android:name="\.WidgetRefreshService"[\s\S]*?\/>/g, '');
  // Legacy unmarked Android Auto blocks
  out = out.replace(/\s*<meta-data\s+android:name="com\.google\.android\.gms\.car\.application"[\s\S]*?\/>/g, '');
  out = out.replace(/\s*<meta-data\s+android:name="androidx\.car\.app\.TintableAttributionIcon"[\s\S]*?\/>/g, '');
  out = out.replace(/\s*<service\s+android:name="\.OpenNewsAutoMediaService"[\s\S]*?<\/service>/g, '');
  out = out.replace(/\s*<provider\s+android:name="\.AutoArtworkProvider"[\s\S]*?\/>/g, '');
  // Legacy unmarked TTS queries block
  out = out.replace(/\s*<queries>[\s\S]*?android\.intent\.action\.TTS_SERVICE[\s\S]*?<\/queries>/g, '');
  return out;
}

function insertBeforeClosingTag(xml, closingTag, blockName, fragment) {
  const idx = xml.lastIndexOf(closingTag);
  if (idx === -1) {
    throw new Error(`Missing closing tag ${closingTag} in AndroidManifest.xml`);
  }
  const before = xml.slice(0, idx).replace(/[ \t\n]+$/, '');
  const after = xml.slice(idx);
  const marked = `\n    <!-- OPENNEWS:${blockName}:start -->\n    ${fragment.trim()}\n    <!-- OPENNEWS:${blockName}:end -->\n    `;
  return `${before}${marked}${after}`;
}

export function syncManifestXml(rawXml, fragmentsDir = __dirname) {
  let xml = rawXml;

  // Keep Android cloud backups disabled so reading history stays on-device.
  xml = xml.replace(/android:allowBackup="true"/g, 'android:allowBackup="false"');

  // Geräte-Abgleich ohne Cloud (Issue #273): Das Ziel-Gerät im eigenen WLAN wird per
  // HTTP angesprochen (Token-geschützt). Ohne Clearnet-Erlaubnis würde Android das blockieren.
  if (!xml.includes('android:usesCleartextTraffic=')) {
    xml = xml.replace(/<application(?=[\s>])/, '<application android:usesCleartextTraffic="true"');
  }

  // Ensure tools namespace and overrideLibrary for optional GenAI libraries.
  if (!xml.includes('xmlns:tools=')) {
    xml = xml.replace('<manifest ', '<manifest xmlns:tools="http://schemas.android.com/tools" ');
  }
  if (!xml.includes('tools:overrideLibrary')) {
    xml = xml.replace(
      /(<manifest[^>]*>)/,
      '$1\n    <uses-sdk tools:overrideLibrary="com.google.mlkit.genai.summarization,com.google.mlkit.genai.common" />',
    );
  }

  // Ensure required permissions are present exactly once.
  for (const perm of PERMISSIONS) {
    if (!xml.includes(`"${perm}"`)) {
      xml = xml.replace(
        /<\/manifest>/,
        `    <uses-permission android:name="${perm}" />\n</manifest>`,
      );
    }
  }

  // Remove both marked blocks and any legacy unmarked blocks so sync is 100% idempotent.
  for (const name of ['briefing', 'push', 'widget', 'auto', 'tts']) {
    xml = stripMarkedBlock(xml, name);
  }
  xml = stripLegacyBlocks(xml);

  const readFragment = (file) => readFileSync(path.join(fragmentsDir, file), 'utf8');
  xml = insertBeforeClosingTag(xml, '</application>', 'briefing', readFragment('briefing-manifest.xml'));
  xml = insertBeforeClosingTag(xml, '</application>', 'push', readFragment('push-manifest.xml'));
  xml = insertBeforeClosingTag(xml, '</application>', 'widget', readFragment('widget-manifest.xml'));
  xml = insertBeforeClosingTag(xml, '</application>', 'auto', readFragment('auto-manifest.xml'));
  xml = insertBeforeClosingTag(xml, '</manifest>', 'tts', readFragment('tts-manifest.xml'));

  // Hard verification: fail immediately if any critical component is missing.
  for (const component of REQUIRED_COMPONENTS) {
    if (!xml.includes(component)) {
      throw new Error(`AndroidManifest.xml verification failed: missing ${component}`);
    }
  }

  return xml.replace(/\n{3,}/g, '\n\n');
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const manifestPath = process.argv[2] || 'android/app/src/main/AndroidManifest.xml';
  const current = readFileSync(manifestPath, 'utf8');
  const next = syncManifestXml(current);
  writeFileSync(manifestPath, next, 'utf8');
}
