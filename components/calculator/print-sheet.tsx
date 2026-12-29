import type { SectionTotals, Totals } from "@/lib/calculations";
import { formatDate, formatEUR, formatShift, formatSignedEUR } from "@/lib/formatting";
import {
  DENOMINATIONS,
  type CalculationInput,
  type CashSectionForm,
  type CashSectionInput,
  type MaybeCents,
  type PaymentForm,
  type ReconciliationForm,
  type Settings,
} from "@/types/reconciliation";

function PrintSection({
  label,
  section,
  input,
  totals,
}: {
  label: string;
  section: CashSectionForm;
  input: CashSectionInput;
  totals: SectionTotals;
}) {
  return (
    <div>
      <h2 className="mb-1 font-semibold">{label}</h2>
      <table className="w-full border-collapse tabular-nums">
        <tbody>
          {DENOMINATIONS.map((d) => (
            <tr key={d} className="border-b border-neutral-300">
              <th scope="row" className="w-16 py-[2.5px] text-left font-semibold">{d} ×</th>
              <td className="py-[2.5px]">{section.quantities[d]}</td>
              <td className="py-[2.5px] text-right">
                {section.quantities[d].trim() ? formatEUR(totals.subtotals[d]) : ""}
              </td>
            </tr>
          ))}
          <tr className="border-b border-neutral-300">
            <th scope="row" colSpan={2} className="py-[2.5px] text-left font-normal">Totali i kartëmonedhave</th>
            <td className="py-[2.5px] text-right">{formatEUR(totals.banknotesCents)}</td>
          </tr>
          <tr>
            <th scope="row" colSpan={2} className="py-[2.5px] text-left font-semibold">HEKRA</th>
            <td className="py-[2.5px] text-right">{formatEUR(input.hekraCents)}</td>
          </tr>
          {section.extras.map((extra, i) =>
            extra.name || extra.amount ? (
              <tr key={extra.id} className="border-t border-neutral-300">
                <th scope="row" colSpan={2} className="py-[2.5px] text-left font-normal">+ {extra.name}</th>
                <td className="py-[2.5px] text-right">{formatEUR(input.extras[i].amountCents)}</td>
              </tr>
            ) : null,
          )}
          <tr className="border-2 border-black font-bold">
            <th scope="row" colSpan={2} className="px-2 py-1 text-left">GJITHSEJ</th>
            <td className="px-2 py-1 text-right">{formatEUR(totals.totalCents)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function Line({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div
      className={`flex justify-between gap-3 border-b border-neutral-300 py-[2.5px] tabular-nums ${bold ? "font-bold" : ""}`}
    >
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

/** Each entry followed by the category total; a single unnamed amount is just the total. */
function PrintCategory({
  label,
  rows,
  amounts,
  totalCents,
}: {
  label: string;
  rows: PaymentForm[];
  amounts: { amountCents: MaybeCents }[];
  totalCents: MaybeCents;
}) {
  const filled = rows
    .map((row, i) => ({ ...row, amountCents: amounts[i].amountCents }))
    .filter((row) => row.name || row.amount);
  const showRows = filled.length > 1 || filled.some((row) => row.name);
  return (
    <>
      {showRows &&
        filled.map((row, i) => (
          <Line key={row.id} label={row.name || `${label} ${i + 1}`} value={formatEUR(row.amountCents)} />
        ))}
      <Line label={showRows ? `Gjithsej ${label}` : label} value={formatEUR(totalCents)} bold />
    </>
  );
}

/** A4 version of the paper sheet. Only visible when printing. */
export function PrintSheet({
  form,
  input,
  totals,
  labels,
}: {
  form: ReconciliationForm;
  input: CalculationInput;
  totals: Totals;
  labels: Settings["sectionLabels"];
}) {
  const header = [
    ["ARKA", form.register],
    ["EMRI ARKATARES", form.employee],
    ["DATA", formatDate(form.date)],
    ["ORA", formatShift(form.shiftStart, form.shiftEnd)],
  ];
  return (
    <article className="hidden bg-white text-[10.5pt] leading-snug text-black print:block">
      <h1 className="mb-4 text-xl font-bold tracking-wide">VPD CENTER</h1>
      <dl className="mb-5 grid grid-cols-[1fr_2fr_1fr_1.2fr] gap-4 border-y border-black py-2">
        {header.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[8pt] font-semibold">{label}</dt>
            <dd className="min-h-5 break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mb-5 grid grid-cols-2 gap-10">
        <PrintSection label={labels.cash1} section={form.cash1} input={input.cash1} totals={totals.cash1} />
        <PrintSection label={labels.cash2} section={form.cash2} input={input.cash2} totals={totals.cash2} />
      </div>
      <div className="mb-5 grid grid-cols-2 gap-10">
        <div>
          <h2 className="mb-1 font-semibold">PAGESAT</h2>
          {form.payments.map((p, i) =>
            p.name || p.amount ? (
              <div key={p.id}>
                <Line label={p.name} value={formatEUR(input.payments[i].amountCents)} />
                {p.amount.includes("+") && (
                  <p className="py-[2.5px] text-[8pt] [overflow-wrap:anywhere]">{p.amount}</p>
                )}
              </div>
            ) : null,
          )}
          <Line label="Gjithsej" value={formatEUR(totals.paymentsCents)} bold />
        </div>
        <div>
          <h2 className="mb-1 font-semibold">FATURAT DHE KTHIMET</h2>
          <PrintCategory label="FATURA" rows={form.fatura} amounts={input.fatura} totalCents={totals.faturaCents} />
          <PrintCategory label="KTHIMET" rows={form.kthimet} amounts={input.kthimet} totalCents={totals.kthimetCents} />
          <PrintCategory label="PA FATUR" rows={form.paFatur} amounts={input.paFatur} totalCents={totals.paFaturCents} />
        </div>
      </div>
      <div className="grid break-inside-avoid grid-cols-2 gap-10">
        <div>
          <h2 className="mb-1 font-semibold">VPD CENTER</h2>
          <Line label="ARKA" value={formatEUR(totals.arkaCents)} />
          <Line label="SISTEMI" value={formatEUR(input.sistemiCents)} />
          <Line label="DIFERENCA" value={formatSignedEUR(totals.differenceCents)} bold />
        </div>
        <div>
          <h2 className="mb-1 font-semibold">Shënime</h2>
          <p className="text-[9pt] break-words whitespace-pre-wrap">{form.notes}</p>
        </div>
      </div>
      <div className="mt-12 grid break-inside-avoid grid-cols-2 gap-10 text-[9pt]">
        <p className="border-t border-black pt-1">Nënshkrimi i arkatarit</p>
        <p className="border-t border-black pt-1">Nënshkrimi i përgjegjësit</p>
      </div>
    </article>
  );
}
