import { Banknote, Plus, X } from "lucide-react";
import { NoteChip } from "@/components/calculator/note-chip";
import { FieldError, MoneyInput, NumberInput, TextInput } from "@/components/calculator/field";
import { Panel } from "@/components/layout/panel";
import type { SectionTotals } from "@/lib/calculations";
import { Button } from "@/components/ui/button";
import { newId } from "@/lib/form";
import { formatEUR } from "@/lib/formatting";
import type { FormErrors } from "@/lib/validations";
import { DENOMINATIONS, type CashSectionForm, type SectionKey } from "@/types/reconciliation";

export function CashSection({
  name,
  label,
  section,
  totals,
  errors,
  onChange,
}: {
  name: SectionKey;
  label: string;
  section: CashSectionForm;
  totals: SectionTotals;
  errors: FormErrors;
  onChange: (section: CashSectionForm) => void;
}) {
  const hekraId = `${name}.hekra`;
  return (
    <Panel title={label} icon={Banknote}>
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="text-xs text-muted-foreground">
            <th scope="col" className="py-2 pl-4 text-left font-normal">Kartëmonedha</th>
            <th scope="col" className="w-28 py-2 text-right font-normal">Sasia</th>
            <th scope="col" className="py-2 pr-4 text-right font-normal">Shuma</th>
          </tr>
        </thead>
        <tbody>
          {DENOMINATIONS.map((d) => {
            const id = `${name}.quantities.${d}`;
            return (
              <tr key={d} className="border-t">
                <th scope="row" className="py-1 pl-4 text-left"><NoteChip denomination={d} /></th>
                <td className="py-1">
                  <NumberInput
                    id={id}
                    aria-label={`${label}, sasia e kartëmonedhave €${d}`}
                    value={section.quantities[d]}
                    error={errors[id]}
                    onValueChange={(value) =>
                      onChange({ ...section, quantities: { ...section.quantities, [d]: value } })
                    }
                  />
                  <FieldError id={id} message={errors[id]} />
                </td>
                <td
                  className={`py-1 pr-4 text-right ${totals.subtotals[d] ? "" : "text-muted-foreground"}`}
                >
                  {formatEUR(totals.subtotals[d])}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="border-t">
            <th scope="row" colSpan={2} className="py-2.5 pl-4 text-left font-normal text-muted-foreground">
              Totali i kartëmonedhave
            </th>
            <td className="py-2.5 pr-4 text-right">{formatEUR(totals.banknotesCents)}</td>
          </tr>
          <tr className="border-t">
            <th scope="row" className="py-1.5 pl-4 text-left font-medium">
              <label htmlFor={hekraId}>HEKRA</label>
            </th>
            <td colSpan={2} className="py-1.5 pr-4">
              <div className="ml-auto max-w-40">
                <MoneyInput
                  id={hekraId}
                  aria-label={`${label}, HEKRA`}
                  value={section.hekra}
                  error={errors[hekraId]}
                  onValueChange={(hekra) => onChange({ ...section, hekra })}
                />
                <FieldError id={hekraId} message={errors[hekraId]} />
              </div>
            </td>
          </tr>
          {section.extras.map((extra, i) => {
            const amountId = `${name}.extras.${i}.amount`;
            const nameId = `${name}.extras.${i}.name`;
            const update = (patch: Partial<typeof extra>) =>
              onChange({
                ...section,
                extras: section.extras.map((e) => (e.id === extra.id ? { ...e, ...patch } : e)),
              });
            return (
              <tr key={extra.id} className="border-t">
                <td colSpan={3} className="px-4 py-1.5">
                  <div className="flex items-start gap-2">
                    <span aria-hidden className="py-1.5 font-semibold text-primary">+</span>
                    <div className="min-w-0 flex-1">
                      <TextInput
                        id={nameId}
                        aria-label={`${label}, përshkrimi i shumës së shtuar ${i + 1}`}
                        placeholder="Përshkrimi (opsional)"
                        value={extra.name}
                        error={errors[nameId]}
                        onValueChange={(value) => update({ name: value })}
                      />
                      <FieldError id={nameId} message={errors[nameId]} />
                    </div>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`${label}, hiq shumën e shtuar ${i + 1}`}
                      onClick={() =>
                        onChange({ ...section, extras: section.extras.filter((e) => e.id !== extra.id) })
                      }
                    >
                      <X aria-hidden />
                    </Button>
                    <div className="w-28 shrink-0">
                      <MoneyInput
                        id={amountId}
                        aria-label={`${label}, shuma e shtuar ${i + 1}`}
                        value={extra.amount}
                        error={errors[amountId]}
                        autoFocus={!extra.amount && !extra.name}
                        onValueChange={(amount) => update({ amount })}
                      />
                      <FieldError id={amountId} message={errors[amountId]} />
                    </div>
                  </div>
                </td>
              </tr>
            );
          })}
          <tr>
            <td colSpan={3} className="px-2 pb-1.5 text-right">
              <Button
                variant="ghost"
                size="sm"
                aria-label={`${label}, shto shumë`}
                onClick={() =>
                  onChange({ ...section, extras: [...section.extras, { id: newId(), name: "", amount: "" }] })
                }
              >
                <Plus aria-hidden /> Shto shumë
              </Button>
            </td>
          </tr>
          <tr className="border-t bg-primary/8 font-semibold text-primary">
            <th scope="row" colSpan={2} className="rounded-bl-lg py-3 pl-4 text-left">Gjithsej</th>
            <td className="rounded-br-lg py-3 pr-4 text-right">{formatEUR(totals.totalCents)}</td>
          </tr>
        </tfoot>
      </table>
    </Panel>
  );
}
