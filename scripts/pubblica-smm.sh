#!/bin/sh
# Pubblica Regia su vato24.it/smm, dentro il repository del sito VATO24.
# Tocca solo la cartella "smm". Con --prova prepara tutto senza pubblicare.
set -eu
cd "$(dirname "$0")/.."
REPO=https://github.com/MicheleRucciDev/Easy-Space.git
WORK=$(mktemp -d)
G() { git -c credential.helper= -c credential.helper='!gh auth git-credential' "$@"; }

grep -q '^VITE_SUPABASE_URL=https://' .env.production
G clone --quiet --depth 1 "$REPO" "$WORK/sito"
npx tsc -b
npx vite build --base=/smm/ --outDir "$WORK/smm" --emptyOutDir

# GitHub Pages non conosce le pagine interne dell'app: ognuna ha la sua copia,
# così si possono ricaricare senza finire sulla pagina 404 del sito principale.
for pagina in aziende azienda incassi profilo team impostazioni; do
  mkdir -p "$WORK/smm/$pagina"
  cp "$WORK/smm/index.html" "$WORK/smm/$pagina/index.html"
done

rm -rf "$WORK/sito/smm"
cp -R "$WORK/smm" "$WORK/sito/smm"
cd "$WORK/sito"
git add -A smm
if git diff --cached --quiet; then echo "Niente di nuovo da pubblicare."; exit 0; fi
git diff --cached --stat | tail -1
if [ "${1:-}" = "--prova" ]; then echo "Prova pronta in $WORK/sito"; exit 0; fi
# Firma con l'indirizzo anonimo di GitHub: quel repository è pubblico.
UTENTE=$(gh api user -q .login)
EMAIL=$(gh api user -q '"\(.id)+\(.login)@users.noreply.github.com"')
git -c user.name="$UTENTE" -c user.email="$EMAIL" commit --quiet -m "Aggiorna Regia in /smm"
G push origin HEAD:main
echo "Pubblicato: https://vato24.it/smm/ (servono un paio di minuti)"
