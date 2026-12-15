#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

version_code=${1:-}
if [[ $# != 1 || ! $version_code =~ ^[1-9][0-9]{0,9}$ ]] || (( version_code > 2100000000 )); then
  echo "Usage: npm run android:release -- <versionCode from 1 to 2100000000>" >&2
  exit 2
fi

# The artifact must identify as exactly the release in version.properties:
# a diverging override code would produce an AAB whose filename/manifest
# disagree with its embedded web version.json. Bump version.properties
# (Play workflow does this) instead of passing a different code here.
expected_code=$(grep -E '^versionCode=' version.properties | head -n 1 | cut -d= -f2- | tr -dc '0-9')
expected_name=$(grep -E '^versionName=' version.properties | head -n 1 | cut -d= -f2- | tr -d '[:space:]')
if [[ -z $expected_code || -z $expected_name ]]; then
  echo "version.properties must define versionCode and versionName." >&2
  exit 2
fi
if [[ $version_code != "$expected_code" ]]; then
  echo "versionCode $version_code does not match version.properties ($expected_code). Bump version.properties first." >&2
  exit 2
fi
# A release built from a dirty tree cannot be traced to a commit.
if [[ -n $(git status --porcelain --untracked-files=no) ]]; then
  echo "Working tree has uncommitted changes; refusing to build an untraceable release artifact." >&2
  git status --short >&2
  exit 2
fi

: "${OPENNEWS_UPLOAD_KEYSTORE:?Set the absolute path to your local PKCS12 upload keystore}"
: "${OPENNEWS_UPLOAD_ALIAS:?Set the upload key alias}"

if [[ $OPENNEWS_UPLOAD_KEYSTORE != /* || ! -f $OPENNEWS_UPLOAD_KEYSTORE ]]; then
  echo "The upload keystore must be an existing file at an absolute path." >&2
  exit 2
fi
keystore=$(realpath -- "$OPENNEWS_UPLOAD_KEYSTORE")
if [[ $keystore == "$(pwd -P)/"* ]]; then
  echo "Keep the upload keystore outside the repository." >&2
  exit 2
fi

jarsigner=${JAVA_HOME:+$JAVA_HOME/bin/}jarsigner
keytool=${JAVA_HOME:+$JAVA_HOME/bin/}keytool
command -v "$jarsigner" >/dev/null
command -v "$keytool" >/dev/null

# Serialize releases from this checkout so one Gradle build cannot replace another's input.
mkdir -p build/android-release
exec 9>build/android-release/.lock
flock 9
signed_bundle="build/android-release/OpenNews-$version_code.aab"
if [[ -e $signed_bundle ]]; then
  echo "A signed bundle with versionCode $version_code already exists: $signed_bundle" >&2
  exit 2
fi

if [[ ! -d android ]]; then
  npm run build
  npx cap add android
fi
npm run android:sync
(cd android && ./gradlew :app:bundleRelease "-PopenNewsVersionCode=$version_code" --no-daemon)

unsigned_bundle=android/app/build/outputs/bundle/release/app-release.aab
work_dir=$(mktemp -d build/android-release/.signing.XXXXXXXX)
trap 'rm -f -- "$work_dir/signed.aab"; rmdir -- "$work_dir"' EXIT
# Read once, without echo. Pass the password only in the signing tools' environment.
IFS= read -r -s -p 'Upload keystore password: ' upload_password
if [[ -t 0 ]]; then printf '\n' >&2; fi
OPENNEWS_SIGNING_PASSWORD="$upload_password" "$jarsigner" \
  -storetype PKCS12 -keystore "$keystore" -storepass:env OPENNEWS_SIGNING_PASSWORD \
  -signedjar "$work_dir/signed.aab" "$unsigned_bundle" "$OPENNEWS_UPLOAD_ALIAS"
OPENNEWS_SIGNING_PASSWORD="$upload_password" "$jarsigner" \
  -verify -strict -storetype PKCS12 -keystore "$keystore" -storepass:env OPENNEWS_SIGNING_PASSWORD \
  "$work_dir/signed.aab" "$OPENNEWS_UPLOAD_ALIAS"
OPENNEWS_SIGNING_PASSWORD="$upload_password" "$keytool" \
  -list -storetype PKCS12 -keystore "$keystore" -storepass:env OPENNEWS_SIGNING_PASSWORD \
  -alias "$OPENNEWS_UPLOAD_ALIAS"
unset upload_password

# Verify the signed artifact's identity (embedded version + commit)
# against this release before it is published anywhere.
expected_commit=$(git rev-parse --short=7 HEAD)
node scripts/verify-android-artifact.mjs \
  --file "$work_dir/signed.aab" \
  --version-name "$expected_name" \
  --version-code "$version_code" \
  --commit "$expected_commit"

# Publish locally only after verification. A hard link fails if another build already wrote this code.
ln -T -- "$work_dir/signed.aab" "$signed_bundle"

# Provenance sidecar: what was built, from which commit, with which hash.
bundle_sha256=$(sha256sum "$signed_bundle" | cut -d' ' -f1)
printf '%s  %s\n' "$bundle_sha256" "$(basename "$signed_bundle")" > "$signed_bundle.sha256"
node -e '
  const fs = require("fs");
  const [out, file, name, code, commit, sha] = process.argv.slice(1);
  fs.writeFileSync(out, JSON.stringify({
    file: file.split("/").pop(),
    sha256: sha,
    versionName: name,
    versionCode: Number(code),
    commit,
    commitFull: require("child_process").execSync("git rev-parse HEAD", { encoding: "utf8" }).trim(),
    builtAt: new Date().toISOString(),
  }, null, 2) + "\n");
' "$signed_bundle.provenance.json" "$signed_bundle" "$expected_name" "$version_code" "$expected_commit" "$bundle_sha256"

git rev-parse HEAD
printf 'versionName=%s versionCode=%s\n%s\n' "$expected_name" "$version_code" "$signed_bundle"
