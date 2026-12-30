# VPD Center – cash reconciliation

Replaces the handwritten register sheet. Records are kept in the browser and synced to a Supabase database. Everyone logs in with their own account. The interface is in Albanian.

    npm install
    npm run dev        # http://localhost:3000
    npm test           # calculation and storage tests
    npm run typecheck
    npm run lint
    npm run build && npm start

## Rules

- Banknote subtotal = denomination × quantity.
- Section total = banknotes + HEKRA + any amounts added below it.
- Each bank (TEB, NLB) has one field that takes a sum such as `2.81+18.99+22.8`. Total payments = TEB + NLB.
- A difference of up to €2.00, over or under, is fine. Beyond that, Historiku shows a warning sign.
- ARKA = MBARIMI ARKES + payments + FATURA + KTHIMET − PA FATUR − FILLIMI ARKES. It is calculated, never typed.
- KTHIMET, PA FATUR and FATURA each take any number of amounts and have their own total.
- DIFERENCA = ARKA − SISTEMI, shown once SISTEMI is entered.
- Records saved with a hand-typed ARKA or an earlier formula keep that value until they are edited and saved again.
- Amounts are integer cents. An invalid entry makes its total show "–" instead of being skipped.

**Statistikat** shows a day, a month or a year, on screen and as a printed A4 report. It uses the saved ARKA; "Kesh" is ARKA minus the bank payments. A period still running is compared with the same days of the one before. The sums are in `lib/statistics.ts`.

Calculations are in `lib/calculations.ts`, input parsing in `lib/validations.ts`, and saving, export and import in `lib/storage.ts`.

## Supabase

1. Create a project at supabase.com and run `supabase/schema.sql` in its SQL Editor.
2. Copy `.env.example` to `.env.local` and fill in the project URL and **secret** key.
3. Restart the app. Records already in the browser are uploaded the first time it opens.

4. In Authentication, turn **off** "Allow new users to sign up": any account in the project can see all records.
5. Add each worker under Authentication → Users → Add user, with "Auto Confirm User" ticked. Removing a user there ends their access.

To put it online, set the same two variables on the host **before** deploying. `npm run dev` and `npm start` only listen on this computer.

Without the variables there is no login and the app works from the browser alone. `proxy.ts` only sends visitors to `/login`; the check that protects the data is `currentUser` in `lib/server/auth.ts`, used by `/api/sync`. Logging out uploads what is left and then removes the records from that browser.

## Data

The browser's localStorage is the working copy, so saving works without internet. `lib/sync.ts` syncs it with Supabase when the app opens, after each change, when the tab is shown again and when the connection returns. The most recently edited version of a record wins. Without Supabase keys the app works from the browser alone.

The calculation in progress is only kept in the browser. **Historiku → Eksporto të gjitha** still makes a backup file; importing merges by record, and restores deleted ones.
