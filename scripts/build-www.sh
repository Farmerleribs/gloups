#!/usr/bin/env bash
# Prépare www/ : les fichiers du site embarqués dans l'app iPhone.
# Mêmes versions figées et mêmes empreintes que la mise en ligne (.github/workflows/pages.yml).
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
TMP="$(mktemp -d)"
( cd "$TMP"
  npm pack @supabase/supabase-js@2.119.0 @fontsource-variable/google-sans-flex@5.3.2 >/dev/null
  tar xzf supabase-supabase-js-2.119.0.tgz && cp package/dist/umd/supabase.js "$ROOT/js/supabase.js" && rm -rf package
  tar xzf fontsource-variable-google-sans-flex-5.3.2.tgz && mkdir -p "$ROOT/fonts" && cp package/files/google-sans-flex-latin-wght-normal.woff2 "$ROOT/fonts/google-sans-flex.woff2" )
rm -rf "$TMP"
sum() { if command -v sha256sum >/dev/null; then sha256sum -c -; else shasum -a 256 -c -; fi; }
echo "a867edbcfb029370aeec7223dd6180b560b621fbe3bc64c6584fb0369d1b7bce  js/supabase.js" | sum
echo "4f2ce47af77a0bb9ec3dbd2e81bab7eb97fbcfcd94e47fa63510bb4271b09113  fonts/google-sans-flex.woff2" | sum
if command -v rsvg-convert >/dev/null; then
  rsvg-convert -w 180 -h 180 icons/icon.svg -o icons/apple-touch-icon.png
  rsvg-convert -w 32 -h 32 icons/icon.svg -o icons/favicon-32.png
fi
rm -rf www && mkdir www
cp -r index.html conditions.html confidentialite.html support.html css js fonts icons audio www/
# Pas de service worker ni de manifeste dans l'app : iOS sert déjà les fichiers depuis l'app.
python3 scripts/build-sounds.py
echo "www prêt : $(du -sh www | cut -f1)"
