#!/usr/bin/env bash
set -euo pipefail

main_java_dir=android/app/src/main/java/io/opennews/app
test_java_dir=android/app/src/test/java/io/opennews/app

mkdir -p "$main_java_dir" "$test_java_dir"
rm -f "$main_java_dir"/*.java "$test_java_dir"/*.java
cp native/android/*.java "$main_java_dir/"
if compgen -G "native/android/test/*.java" > /dev/null; then
  cp native/android/test/*.java "$test_java_dir/"
fi

cp native/android/release-version.gradle android/app/release-version.gradle

node -e '
const fs = require("fs");

function patchFile(file, mutate) {
  const before = fs.readFileSync(file, "utf8");
  const after = mutate(before);
  if (after !== before) fs.writeFileSync(file, after, "utf8");
}

function insertAfterFirst(text, anchorRegex, lineToAdd, checkSubstring) {
  if (text.includes(checkSubstring || lineToAdd.trim())) return text;
  return text.replace(anchorRegex, match => `${match}\n${lineToAdd}`);
}

patchFile("android/build.gradle", text => {
  let next = insertAfterFirst(text, /mavenCentral\(\)/, "        gradlePluginPortal()", "gradlePluginPortal()");
  next = insertAfterFirst(
    next,
    /classpath\s+["\x27]com\.android\.tools\.build:gradle:[^"\x27]+["\x27]/,
    "        classpath \x27com.github.triplet.gradle:play-publisher:3.13.0\x27",
    "com.github.triplet.gradle:play-publisher"
  );
  return next;
});

patchFile("android/app/build.gradle", text => {
  let next = text;
  if (!next.split(/\r?\n/).some(l => l.trim() === "apply from: \x27release-version.gradle\x27")) {
    next = next.replace(/\s*$/, "") + "\n\napply from: \x27release-version.gradle\x27\n";
  }
  next = insertAfterFirst(
    next,
    /testImplementation\s+["\x27]junit:junit:[^"\x27]+["\x27]/,
    "    testImplementation \x27org.json:json:20240303\x27",
    "org.json:json"
  );
  next = insertAfterFirst(
    next,
    /^android\s*\{/m,
    "    testOptions { unitTests.returnDefaultValues = true }",
    "returnDefaultValues"
  );
  const implDeps = [
    ["com.google.mlkit:translate", "    implementation \x27com.google.mlkit:translate:17.0.3\x27"],
    ["com.google.firebase:firebase-messaging", "    implementation \x27com.google.firebase:firebase-messaging:26.0.1\x27"],
    ["com.google.mlkit:genai-summarization", "    implementation \x27com.google.mlkit:genai-summarization:1.0.0-beta1\x27"],
    [
      "androidx.media3:media3-session",
      [
        "    implementation \x27androidx.media3:media3-session:1.5.1\x27",
        "    implementation \x27androidx.media3:media3-exoplayer:1.5.1\x27",
        "    implementation \x27androidx.media3:media3-common:1.5.1\x27",
        "    implementation \x27androidx.media3:media3-datasource:1.5.1\x27",
        "    implementation \x27com.google.guava:guava:33.3.1-android\x27",
      ].join("\n"),
    ],
  ];
  for (const [marker, block] of implDeps) {
    next = insertAfterFirst(next, /^dependencies\s*\{/m, block, marker);
  }
  return next;
});
'

cp -r native/android/widget/. android/app/src/main/res/
cp -r native/android/auto/. android/app/src/main/res/
install -Dm644 native/android/notifications/ic_stat_opennews.xml android/app/src/main/res/drawable/ic_stat_opennews.xml

node native/android/sync-manifest.mjs android/app/src/main/AndroidManifest.xml
