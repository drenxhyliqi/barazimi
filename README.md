# VPD Center – cash reconciliation

Replaces the handwritten register sheet. Everything runs in the browser: there is no server, account or database. The interface is in Albanian.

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
- A difference of up to €2.00, over or under, is fine. Beyond that, saving warns and Historiku shows a warning sign.
- ARKA = MBARIMI ARKES + payments + FATURA + KTHIMET − PA FATUR − FILLIMI ARKES. It is calculated, never typed.
- KTHIMET, PA FATUR and FATURA each take any number of amounts and have their own total.
- DIFERENCA = ARKA − SISTEMI, shown once SISTEMI is entered.
- Records saved with a hand-typed ARKA or an earlier formula keep that value until they are edited and saved again.
- Amounts are integer cents. An invalid entry makes its total show "–" instead of being skipped.

Calculations are in `lib/calculations.ts`, input parsing in `lib/validations.ts`, and saving, export and import in `lib/storage.ts`.

## Data

Records are kept in the browser's localStorage, on one device. Clearing browser data deletes them, so use **Historiku → Eksporto të gjitha** regularly. Importing merges by record: nothing is deleted, and the most recently edited version wins.
