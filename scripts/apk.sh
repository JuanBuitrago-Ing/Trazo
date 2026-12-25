#!/usr/bin/env bash
# Arma el APK con la app adentro. Uso: scripts/apk.sh <version> <código> <salida.apk>
# Necesita aapt2, zipalign, apksigner y dalvik-exchange (paquetes de Ubuntu), y:
#   ANDROID_JAR   clases y recursos de Android 14 (android-all de Robolectric, o android.jar del SDK)
#   TRAZO_KEY     llave de firma .p12, y TRAZO_KEY_PASS un archivo con su clave. Nunca van en el repositorio.
set -euo pipefail
cd "$(dirname "$0")/.."
name=$1 code=$2 out=$3
unset JAVA_TOOL_OPTIONS
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

npm run build
mkdir -p "$tmp/assets/www" "$tmp/gen" "$tmp/classes"
cp -r dist/. "$tmp/assets/www/"
rm -rf "$tmp/assets/www/sw.js" "$tmp/assets/www/Trazo.apk" "$tmp/assets/www/novedad"

aapt2 compile --dir android/res -o "$tmp/res.zip"
aapt2 link -I "$ANDROID_JAR" --manifest android/AndroidManifest.xml --java "$tmp/gen" -A "$tmp/assets" \
  --version-name "$name" --version-code "$code" -o "$tmp/base.apk" "$tmp/res.zip"
javac -nowarn -Xlint:-options --release 8 -cp "$ANDROID_JAR" -d "$tmp/classes" $(find android/src "$tmp/gen" -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output="$tmp/classes.dex" "$tmp/classes"
(cd "$tmp" && zip -q -j base.apk classes.dex)
zipalign -f 4 "$tmp/base.apk" "$tmp/aligned.apk"
apksigner sign --ks "$TRAZO_KEY" --ks-pass "file:$TRAZO_KEY_PASS" --out "$out" "$tmp/aligned.apk"
rm -f "$out.idsig"
apksigner verify --verbose "$out"
