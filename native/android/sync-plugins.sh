#!/usr/bin/env bash
set -euo pipefail
cp native/android/*.java android/app/src/main/java/io/opennews/app/
mkdir -p android/app/src/test/java/io/opennews/app
if compgen -G "native/android/test/*.java" > /dev/null; then
  cp native/android/test/*.java android/app/src/test/java/io/opennews/app/
fi
gradle=android/app/build.gradle
root_gradle=android/build.gradle
if ! grep -q 'gradlePluginPortal()' "$root_gradle"; then
  sed -i '0,/mavenCentral()/{//a\        gradlePluginPortal()
}' "$root_gradle"
fi
if ! grep -q 'com.github.triplet.gradle:play-publisher' "$root_gradle"; then
  sed -i "/classpath 'com.android.tools.build:gradle:/a\        classpath 'com.github.triplet.gradle:play-publisher:3.13.0'" "$root_gradle"
fi
cp native/android/release-version.gradle android/app/release-version.gradle
if ! grep -Fxq "apply from: 'release-version.gradle'" "$gradle"; then
  printf "\napply from: 'release-version.gradle'\n" >> "$gradle"
fi
if ! grep -q 'org.json:json' "$gradle"; then
  sed -i "/testImplementation \"junit:junit:/a\    testImplementation 'org.json:json:20240303'" "$gradle"
fi
if ! grep -q 'returnDefaultValues' "$gradle"; then
  sed -i "/^android {/a\    testOptions { unitTests.returnDefaultValues = true }" "$gradle"
fi
if ! grep -q 'com.google.mlkit:translate' "$gradle"; then
  sed -i "/^dependencies {/a\    implementation 'com.google.mlkit:translate:17.0.3'" "$gradle"
fi
if ! grep -q 'com.google.firebase:firebase-messaging' "$gradle"; then
  sed -i "/^dependencies {/a\    implementation 'com.google.firebase:firebase-messaging:26.0.1'" "$gradle"
fi

if ! grep -q 'com.google.mlkit:genai-summarization' "$gradle"; then
  sed -i "/^dependencies {/a\    implementation 'com.google.mlkit:genai-summarization:1.0.0-beta1'" "$gradle"
fi
if ! grep -q 'androidx.media3:media3-session' "$gradle"; then
  sed -i "/^dependencies {/a\    implementation 'androidx.media3:media3-session:1.5.1'\n    implementation 'androidx.media3:media3-exoplayer:1.5.1'\n    implementation 'androidx.media3:media3-common:1.5.1'\n    implementation 'androidx.media3:media3-datasource:1.5.1'\n    implementation 'com.google.guava:guava:33.3.1-android'" "$gradle"
fi

cp -r native/android/widget/. android/app/src/main/res/
cp -r native/android/auto/. android/app/src/main/res/
install -Dm644 native/android/notifications/ic_stat_opennews.xml android/app/src/main/res/drawable/ic_stat_opennews.xml

manifest=android/app/src/main/AndroidManifest.xml
node native/android/sync-manifest.mjs "$manifest"
