#!/usr/bin/env bash
# Arma el APK con la app adentro. Uso: scripts/apk.sh <version> <código> <salida.apk> [salida.aab]
# Con el cuarto argumento arma también el paquete .aab, que es el que recibe Google Play.
# Necesita aapt2, zipalign, apksigner y dalvik-exchange (paquetes de Ubuntu), y:
#   ANDROID_JAR   clases y recursos de Android 14 (android-all de Robolectric, o android.jar del SDK)
#   TRAZO_KEY     llave de firma .p12, y TRAZO_KEY_PASS un archivo con su clave. Nunca van en el repositorio.
#   TIENDA=1      para Google Play y AppGallery: la app no busca versiones nuevas por su cuenta.
#   BUNDLETOOL    bundletool-all.jar de github.com/google/bundletool. Solo para el .aab.
set -euo pipefail
cd "$(dirname "$0")/.."
name=$1 code=$2 out=$3 aab=${4:-}
unset JAVA_TOOL_OPTIONS
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

npm run build
mkdir -p "$tmp/assets/www" "$tmp/gen" "$tmp/classes"
cp -r dist/. "$tmp/assets/www/"
rm -rf "$tmp/assets/www/sw.js" "$tmp/assets/www/Trazo.apk" "$tmp/assets/www/novedad"

cp -r android/res "$tmp/res"
if [ -n "${TIENDA:-}" ]; then
  sed -i 's|\(name="novedades"[^>]*>\)[^<]*|\1|' "$tmp/res/values/novedades.xml"
  grep -q 'name="novedades"[^>]*></string>' "$tmp/res/values/novedades.xml"
fi
aapt2 compile --dir "$tmp/res" -o "$tmp/res.zip"
aapt2 link -I "$ANDROID_JAR" --manifest android/AndroidManifest.xml --java "$tmp/gen" -A "$tmp/assets" \
  --version-name "$name" --version-code "$code" -o "$tmp/base.apk" "$tmp/res.zip"
javac -nowarn -Xlint:-options --release 8 -cp "$ANDROID_JAR" -d "$tmp/classes" $(find android/src "$tmp/gen" -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output="$tmp/classes.dex" "$tmp/classes"
(cd "$tmp" && zip -q -j base.apk classes.dex)
zipalign -f 4 "$tmp/base.apk" "$tmp/aligned.apk"
apksigner sign --ks "$TRAZO_KEY" --ks-pass "file:$TRAZO_KEY_PASS" --out "$out" "$tmp/aligned.apk"
rm -f "$out.idsig"
apksigner verify --verbose "$out"

if [ -n "$aab" ]; then
  aapt2 link --proto-format -I "$ANDROID_JAR" --manifest android/AndroidManifest.xml -A "$tmp/assets" \
    --version-name "$name" --version-code "$code" -o "$tmp/proto.apk" "$tmp/res.zip"
  mkdir -p "$tmp/base/manifest" "$tmp/base/dex"
  unzip -q "$tmp/proto.apk" -d "$tmp/base"
  mv "$tmp/base/AndroidManifest.xml" "$tmp/base/manifest/"
  cp "$tmp/classes.dex" "$tmp/base/dex/"
  (cd "$tmp/base" && zip -q -r ../base.zip .)
  rm -f "$aab"
  java -jar "$BUNDLETOOL" build-bundle --modules="$tmp/base.zip" --output="$aab"
  jarsigner -keystore "$TRAZO_KEY" -storepass:file "$TRAZO_KEY_PASS" -sigalg SHA256withRSA -digestalg SHA-256 "$aab" "${TRAZO_ALIAS:-trazo}" > /dev/null
  java -jar "$BUNDLETOOL" validate --bundle="$aab" > /dev/null
  jarsigner -verify "$aab" | grep -q "jar verified"
  echo "$aab listo"
fi
