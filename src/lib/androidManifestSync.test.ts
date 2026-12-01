import assert from 'node:assert/strict';
import test from 'node:test';
import { syncManifestXml } from '../../native/android/sync-manifest.mjs';

const BASE_MANIFEST = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application
        android:allowBackup="true"
        android:label="OpenNews">
        <activity android:name=".MainActivity" android:exported="true" />
    </application>
    <uses-permission android:name="android.permission.INTERNET" />
</manifest>
`;

test('syncManifestXml injects AutoArtworkProvider, NotificationActionReceiver, and WidgetRefreshService idempotently', () => {
  const first = syncManifestXml(BASE_MANIFEST);
  const second = syncManifestXml(first);

  assert.equal(second, first);
  assert.ok(first.includes('android:allowBackup="false"'));
  assert.ok(!first.includes('android:allowBackup="true"'));
  assert.ok(first.includes('AutoArtworkProvider'));
  assert.ok(first.includes('OpenNewsAutoMediaService'));
  assert.ok(first.includes('NotificationActionReceiver'));
  assert.ok(first.includes('WidgetRefreshService'));
  assert.equal(first.match(/AutoArtworkProvider/g)?.length, 1);
  assert.equal(first.match(/OpenNewsAutoMediaService/g)?.length, 1);
});

test('syncManifestXml upgrades legacy manifests that had OpenNewsAutoMediaService without AutoArtworkProvider', () => {
  const legacyManifest = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application android:allowBackup="false" android:label="OpenNews">
        <meta-data android:name="com.google.android.gms.car.application"
            android:resource="@xml/automotive_app_desc" />
        <service android:name=".OpenNewsAutoMediaService" android:exported="true">
            <intent-filter>
                <action android:name="androidx.media3.session.MediaLibraryService" />
            </intent-filter>
        </service>
    </application>
</manifest>
`;

  const upgraded = syncManifestXml(legacyManifest);
  assert.ok(upgraded.includes('AutoArtworkProvider'));
  assert.equal(upgraded.match(/OpenNewsAutoMediaService/g)?.length, 1);
  assert.equal(syncManifestXml(upgraded), upgraded);
});
