# Regia

App per tenere traccia dei caricamenti social: calendario video / post / storie e elenco aziende.

I dati si salvano nel cloud **per organizzazione**. Ogni persona accede col proprio account e condivide il workspace del team.

**Sito:** [https://sanfelix2004.github.io/social-media-manager-web/](https://sanfelix2004.github.io/social-media-manager-web/)

## Avvio locale

```bash
npm install
npm run dev
```

## Database (Supabase, gratis)

1. Crea un progetto su [supabase.com](https://supabase.com/dashboard).
2. SQL Editor → incolla `supabase/schema.sql` → Run.
3. Authentication → Email: spegni **Confirm email**.
4. Authentication → URL Configuration: aggiungi `http://localhost:5173` e `https://sanfelix2004.github.io/social-media-manager-web/`.
5. Settings → API: copia Project URL e `anon` `public` key.
6. All’apertura dell’app, incolla URL e chiave (oppure mettile in `.env` come `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`).

Poi crea un account, crea l’organizzazione (es. la tua agenzia) e invita i colleghi con il codice.
