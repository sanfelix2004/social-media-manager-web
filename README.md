# Regia

Il calendario social condiviso: cosa esce, quando esce e chi se ne occupa.

**Sito:** [vato24.it/smm](https://vato24.it/smm/)

Il vecchio indirizzo, [sanfelix2004.github.io/social-media-manager-web](https://sanfelix2004.github.io/social-media-manager-web/), resta attivo e usa lo stesso database: serve a importare i contenuti salvati nel browser prima degli account. Si aggiorna da solo a ogni push su `main`. Per aggiornare anche vato24.it/smm:

```bash
scripts/pubblica-smm.sh
```

- Più aziende, ognuna con logo, referente, calendario e persone.
- Calendario di tutte le aziende insieme, o di una sola.
- Un link per il cliente che apre il calendario della sua azienda senza account: guarda, commenta e approva.
- Un link unico per il socio, che diventa titolare di tutte le aziende di chi lo invita.
- Incassi: compenso fisso con scadenze automatiche, entrate singole, ritardi e grafico dell'anno. Li vede solo il titolare.
- Inviti con un link monouso da mandare su WhatsApp, email o dove vuoi. Scade dopo 7 giorni e si può annullare.
- Video, post e storie con testo, link al materiale, assegnatario, stato e commenti.
- Il cliente approva o chiede modifiche dal telefono.
- Trascina per spostare, `⌥`/`Ctrl` e trascina per copiare, `⌘C`/`⌘V` tra i giorni, `N` per un contenuto nuovo.

| Ruolo | Può |
| --- | --- |
| Titolare | Tutto, compresi gli incassi ed eliminare l'azienda |
| Amministratore | Contenuti, dati dell'azienda, collaboratori e clienti |
| Collaboratore | Creare, modificare e spostare i contenuti |
| Cliente | Guardare, commentare, approvare |

I permessi sono regole del database (`supabase/migrations`), non solo pulsanti nascosti.

## Provarla sul tuo computer

Non serve nessun account: parte anche un database locale.

```bash
npm install
npm run dev:local
```

Apri <http://localhost:5173/social-media-manager-web/>. I dati restano nella cartella `.local-db`: cancellala per ripartire da zero.
I promemoria non vengono spediti, nella scheda dell'azienda risultano non attivi e il link per la nuova password compare nel terminale. Il tempo reale in locale non c'è: gli altri vedono le modifiche entro 30 secondi.

## Metterla online

1. Crea un progetto su [Supabase](https://supabase.com/dashboard).
2. Nell'SQL Editor esegui in ordine i file in `supabase/migrations`.
3. In **Authentication → Sign In / Providers → Email** spegni *Confirm email*, oppure configura un SMTP tuo: la posta integrata di Supabase scrive solo ai membri del progetto, quindi gli invitati non riceverebbero la conferma. Lo stesso SMTP serve per "Password dimenticata".
4. In **Authentication → URL Configuration** imposta come *Site URL* e tra le *Redirect URLs* l'indirizzo del sito.
5. Copia `.env.example` in `.env.production` e inserisci URL e chiave *publishable*. È una chiave pubblica e va nel repository. La chiave *secret* mai.
6. Un push su `main` esegue i test e pubblica su GitHub Pages.

### Promemoria via email

Due ore prima di ogni uscita il server manda un'email a chi gestisce l'azienda e al cliente, anche se nessuno ha Regia aperta. Ogni 5 minuti `pg_cron` controlla le scadenze e, se serve, chiama la Edge Function `promemoria`, che spedisce da una casella Gmail.

1. Pubblica `supabase/functions/promemoria` con la verifica del JWT spenta: chi chiama lo controllano le funzioni del database.
2. In **Edge Functions → Secrets** aggiungi `GMAIL_USER` e `GMAIL_APP_PASSWORD`, una [password per le app](https://myaccount.google.com/apppasswords) di Google. Mai nel repository.
3. Nell'SQL Editor indica l'indirizzo della funzione e l'account autorizzato. Le registrazioni sono aperte, quindi partono email solo per le aziende di cui quell'account è titolare:

```sql
update private.reminder_config set function_url = 'https://<progetto>.supabase.co/functions/v1/promemoria';
insert into private.mail_senders select id from public.profiles where email = '<email dell''account>';
```

4. In **Aziende**, nella scheda *Dati*, scrivi gli indirizzi e premi *Manda una prova a te*.

## Comandi

```bash
npm test
npm run lint
npm run build
```
