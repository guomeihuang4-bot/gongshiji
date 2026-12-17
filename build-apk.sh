#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
bash build-src/build.sh
sdk="${ANDROID_HOME:?Set ANDROID_HOME}"
bt="$sdk/build-tools/34.0.0"
platform="$sdk/platforms/android-34/android.jar"
src=gongshiji-app/app/src/main
out=build
mkdir -p "$out"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/classes" "$tmp/dex"
sed -e 's|<manifest |<manifest package="com.deepseekharness.gongshiji" android:versionCode="3" android:versionName="1.1" |' -e 's|android:name=".MainActivity"|android:name="com.dsha.gongshiji.MainActivity"|' -e '0,/<uses-permission/{ /<uses-permission/i\    <uses-sdk android:minSdkVersion="24" android:targetSdkVersion="34" />
}' "$src/AndroidManifest.xml"  > "$tmp/AndroidManifest.xml"
"$bt/aapt2" compile --dir "$src/res" -o "$tmp/res.zip"
"$bt/aapt2" link -I "$platform" --manifest "$tmp/AndroidManifest.xml" --java "$tmp/gen" --custom-package com.dsha.gongshiji -A "$src/assets" -o "$tmp/base.apk" "$tmp/res.zip"
java com.sun.tools.javac.Main -parameters -encoding UTF-8 -source 8 -target 8 -bootclasspath "$platform:$bt/core-lambda-stubs.jar" -d "$tmp/classes" "$src/java/com/dsha/gongshiji/"*.java "$tmp/gen/com/dsha/gongshiji/R.java"
"$bt/d8" --release --min-api 24 --lib "$platform" --output "$tmp/dex" "$tmp"/classes/com/dsha/gongshiji/*.class
python3 - "$tmp" <<'PY'
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED,ZipInfo
import sys
p=Path(sys.argv[1])
with ZipFile(p/'base.apk','a') as z:z.writestr(ZipInfo('classes.dex'),(p/'dex/classes.dex').read_bytes(),ZIP_DEFLATED)
PY
"$bt/zipalign" -f 4 "$tmp/base.apk" "$out/unsigned.apk"
if [[ -n "${KEYSTORE:-}" ]]; then
 "$bt/apksigner" sign --ks "$KEYSTORE" --ks-key-alias "$KEY_ALIAS" --ks-pass env:STORE_PASS --key-pass env:KEY_PASS --v4-signing-enabled false --out "$out/工时记-1.1.apk" "$out/unsigned.apk"
 "$bt/apksigner" verify --verbose "$out/工时记-1.1.apk"
fi
