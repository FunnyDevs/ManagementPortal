# SATER — Gestionale consorzio

Gestionale per un'azienda che amministra un consorzio di aziende:
- **Clienti:** anagrafica unica per cliente, collegata alle aziende del consorzio che gli fatturano; fatture, incassi e restituzioni.
- **Contabilità mensile:** cassa e conti bancari per società.
- **Debiti:** gestiti a parte, con i pagamenti che entrano in contabilità.

## Avvio rapido

Requisiti: Node.js ≥ 20.19.

```bash
npm install
cp apps/api/.env.example apps/api/.env
npm run dev
```

- Frontend: http://localhost:5173
- API: http://127.0.0.1:3001/api, raggiungibile dal frontend tramite il proxy di Vite.

Al primo avvio l'API crea il database SQLite (`data/sater.db`) e applica le migrazioni. Il database parte vuoto: l'unica cosa creata è l'insieme delle categorie di sistema.

### Primi passi nell'applicazione
1. **Impostazioni → Aziende consorzio:** inserisci le aziende del consorzio.
2. **Impostazioni → Banche e conti:** crea la cassa (o più casse) e i conti bancari. Ogni banca appartiene a un'azienda e ha IBAN, SWIFT/BIC e codice univoco. Il saldo si calcola dai movimenti: per partire da un saldo esistente, registra un movimento d'entrata con una categoria apposita (es. "Saldo iniziale").
3. **Impostazioni → Categorie movimenti:** crea le voci di entrata e uscita. Esempi:
   - Entrate varie (entrata);
   - Uscite clienti (uscita, cliente obbligatorio);
   - Uscite diverse;
   - Uscite personali (beneficiario obbligatorio, testo libero: es. Sergio, Arturo);
   - Spese bancarie, Bonifici/assegni, Spese ufficio.
4. **Clienti:** crea il cliente e scegli le aziende del consorzio che gli fatturano. Poi registra fatture, incassi e restituzioni.

### Produzione
```bash
npm run build
npm start
```
L'API serve anche la build del frontend (`WEB_DIST_PATH`).

## Architettura

Monorepo con npm workspaces, tutto in TypeScript.

```
packages/shared   costanti di dominio, schemi Zod, tipi DTO, utility importi/date (usati da API e web)
apps/api          Fastify + Drizzle ORM + SQLite (better-sqlite3)
  src/config      variabili d'ambiente validate
  src/core        errori applicativi, gestione errori HTTP, validazione, rotte CRUD generiche
  src/db          schema, client, migrazioni (cartella drizzle/)
  src/modules/*   un modulo per risorsa: *.repository (query) → *.service (regole e transazioni) → *.routes (HTTP)
apps/web          React + Vite + TanStack Query + react-router + i18next
  src/api         client HTTP e hook di query/mutazione
  src/components  layout, modale, form generico guidato da definizioni dei campi, UI di base
  src/pages       dashboard, clienti, scheda cliente, contabilità, debiti, impostazioni
  src/i18n        testi dell'interfaccia (locales/it.json)
```

Principi:
- **Nessuna stringa cablata.** I testi stanno in `it.json`. L'API restituisce codici di errore (`ERROR_CODES`) che il frontend traduce. Rotte, enum e limiti sono in `packages/shared`.
- **Validazione condivisa.** Gli stessi schemi Zod validano i form nel browser e le richieste nell'API.
- **Importi in centesimi** (interi) e **date ISO**: nessun errore di arrotondamento.
- **Integrità.** Chiavi esterne con `RESTRICT` dove una cancellazione romperebbe la contabilità (es. un cliente con fatture non si elimina) e transazioni per le operazioni che scrivono più tabelle.

## Modello dati

| Tabella | Contenuto |
|---|---|
| `companies` | Aziende del consorzio |
| `accounts` | Conti: `cash` (casse) o `bank` (con `company_id` obbligatorio, IBAN validato, SWIFT/BIC, codice univoco) |
| `categories` | Categorie dei movimenti (entrata/uscita, conti su cui si usano, cliente o beneficiario obbligatorio). Quelle con `code` sono di sistema |
| `clients` | Clienti (anagrafica unica, con P.IVA) |
| `client_company_links` | Collegamento molti-a-molti: cliente ↔ aziende del consorzio che gli fatturano |
| `invoices` | Fattura (numero libero, data, importo IVA inclusa, aliquota IVA in punti base — 2200 = 22% —, offerta, firmata), emessa al cliente da un'azienda del consorzio collegata. L'imponibile si calcola dall'importo e dall'aliquota |
| `invoice_entries` | Voci della fattura: `payment` (incasso → entrata) e `refund` ("restituiti" → uscita) |
| `transfers` | Giroconti e prelievi banca → cassa (due movimenti collegati) |
| `debts` | Debiti: data, creditore e fattura (testo libero), totale fattura, debito, **importo concordato** |
| `debt_payments` | Pagamenti e acconti del debito → uscita nel mese del pagamento |
| `movements` | Registro contabile unico. I movimenti generati puntano alla loro origine e si aggiornano o eliminano con essa |

Il saldo di un conto in un mese è la somma dei movimenti precedenti (il riporto) più i movimenti del mese. Il residuo di un debito si calcola sull'importo concordato, se presente, altrimenti sul debito.

## Script

| Comando | Descrizione |
|---|---|
| `npm run dev` | API e frontend in sviluppo |
| `npm run typecheck` | Controllo dei tipi di tutti i pacchetti |
| `npm run build` / `npm start` | Build e avvio di produzione |
| `npm run db:generate` | Genera una nuova migrazione dopo una modifica a `schema.ts` |
| `npm run db:migrate` | Applica le migrazioni (eseguito anche all'avvio dell'API) |
