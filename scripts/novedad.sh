#!/usr/bin/env bash
# Deja lista una versión nueva para las apps ya instaladas, sin otro APK. Usa lo que haya en `dist`.
# Uso: scripts/novedad.sh <versión> <código> <APK mínimo> [carpeta]
# <APK mínimo> es el código del APK más viejo que puede usarla: sube solo si cambia algo de `android/`.
# Necesita TRAZO_KEY y TRAZO_KEY_PASS, como scripts/apk.sh: la app solo acepta lo que firma su misma llave.
set -euo pipefail
cd "$(dirname "$0")/.."
name=$1 code=$2 needs=$3 out=$(realpath -m "${4:-public/novedad}")
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp -r dist "$tmp/www"
rm -rf "$tmp/www/sw.js" "$tmp/www/Trazo.apk" "$tmp/www/novedad"
printf '%s\n%s\n' "$code" "$name" > "$tmp/www/version.txt"
(cd "$tmp/www" && zip -q -9 -r -X "$tmp/n.zip" .)
sign=$(openssl pkcs12 -in "$TRAZO_KEY" -passin "file:$TRAZO_KEY_PASS" -nodes -nocerts 2>/dev/null | openssl dgst -sha256 -sign /dev/stdin "$tmp/n.zip" | base64 -w0)
[ ${#sign} -gt 60 ]
mkdir -p "$out"
rm -f "$out"/novedad*.zip
cp "$tmp/n.zip" "$out/novedad-$code.zip"
printf '{"code":%s,"name":"%s","needs":%s,"sign":"%s"}\n' "$code" "$name" "$needs" "$sign" > "$out/novedad.json"
ls -l "$out"
