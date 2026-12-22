#!/usr/bin/env bash
# Compile le prototype sans Gradle : ./build.sh sortie.apk (Android SDK requis)
set -euo pipefail
OUT="$(realpath -m "$1")"; cd "$(dirname "$0")"
BT="$(ls -d "$ANDROID_HOME"/build-tools/3[5-9]* | grep -v rc | sort -V | tail -1)"; JAR="$(ls -d "$ANDROID_HOME"/platforms/android-36*/android.jar | head -1)"; W="$(mktemp -d)"
"$BT/aapt2" compile --dir res -o "$W/res.zip"
"$BT/aapt2" link -I "$JAR" --manifest AndroidManifest.xml --java "$W/gen" -o "$W/a.apk" "$W/res.zip"
javac -nowarn -source 17 -target 17 -cp "$JAR" -d "$W/cls" $(find src "$W/gen" -name '*.java')
"$BT/d8" --lib "$JAR" --min-api 29 --output "$W" $(find "$W/cls" -name '*.class')
(cd "$W" && zip -q a.apk classes.dex)
"$BT/zipalign" -f 4 "$W/a.apk" "$W/b.apk"
keytool -genkeypair -keystore "$W/k" -storepass android -keypass android -alias k -keyalg RSA -validity 3650 -dname CN=proto >/dev/null 2>&1
"$BT/apksigner" sign --ks "$W/k" --ks-pass pass:android --out "$OUT" "$W/b.apk"
echo "$OUT"
