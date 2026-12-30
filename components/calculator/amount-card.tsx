import { Minus, Plus, X } from "lucide-react";
import { FieldError, MoneyInput, TextInput } from "@/components/calculator/field";
import { Amount } from "@/components/ui/number-flow-trading";
import { Button } from "@/components/ui/button";
import { isEmptyRow, withBlankRow } from "@/lib/form";
import { cn } from "@/lib/utils";
import type { FormErrors } from "@/lib/validations";
import type { MaybeCents, PaymentForm } from "@/types/reconciliation";

const EFFECTS = {
  add: { sign: "+", icon: Plus, text: "Shtohet te ARKA", badge: "bg-accent text-primary" },
  subtract: { sign: "−", icon: Minus, text: "Zbritet nga ARKA", badge: "bg-accent text-foreground" },
};

/** One category. There is always an empty line at the end, so nothing has to be "added". */
export function AmountCard({
  name,
  label,
  effect,
  rows,
  totalCents,
  errors,
  onChange,
}: {
  name: "kthimet" | "paFatur" | "fatura";
  label: string;
  effect: keyof typeof EFFECTS;
  rows: PaymentForm[];
  totalCents: MaybeCents;
  errors: FormErrors;
  onChange: (rows: PaymentForm[]) => void;
}) {
  const { sign, icon: Icon, text, badge } = EFFECTS[effect];
  const update = (id: string, patch: Partial<PaymentForm>) =>
    onChange(withBlankRow(rows.map((row) => (row.id === id ? { ...row, ...patch } : row))));

  return (
    <section aria-label={label} className="flex flex-col rounded-lg border bg-card">
      <div className="flex items-center gap-3 rounded-t-lg border-b bg-muted px-4 py-3">
        <span
          aria-hidden
          className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", badge)}
        >
          <Icon className="size-6" strokeWidth={2.5} />
        </span>
        <div className="min-w-0">
          <h2 className="text-base leading-tight font-semibold">{label}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{text}</p>
        </div>
      </div>

      <div
        className="flex-1 space-y-2.5 p-4"
        onBlur={(e) => {
          // Tidy emptied lines once the user has left the card, not while typing.
          if (e.currentTarget.contains(e.relatedTarget)) return;
          const firstEmpty = rows.find(isEmptyRow);
          const tidy = rows.filter((row) => !isEmptyRow(row) || row === firstEmpty);
          if (tidy.length < rows.length) {
            onChange([...tidy.filter((row) => !isEmptyRow(row)), ...tidy.filter(isEmptyRow)]);
          }
        }}
      >
        {rows.map((row, i) => {
          const nameId = `${name}.${i}.name`;
          const amountId = `${name}.${i}.amount`;
          return (
            <div key={row.id}>
              {/* Note and amount share one box, so the note has room even in a narrow card. */}
              <div className="relative">
                <TextInput
                  id={nameId}
                  aria-label={`${label} ${i + 1}, përshkrimi (opsional)`}
                  placeholder="Shënim"
                  className="relative h-9 rounded-b-none border-b-0 bg-muted/60 pr-9 focus-visible:z-10"
                  value={row.name}
                  error={errors[nameId]}
                  onValueChange={(value) => update(row.id, { name: value })}
                />
                <MoneyInput
                  id={amountId}
                  aria-label={`${label} ${i + 1}, shuma`}
                  className="rounded-t-none"
                  value={row.amount}
                  error={errors[amountId]}
                  onValueChange={(amount) => update(row.id, { amount })}
                />
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Fshi ${label} ${i + 1}`}
                  className={cn("absolute top-1.5 right-1.5 z-20 pointer-coarse:top-0 pointer-coarse:right-0 pointer-coarse:size-9", isEmptyRow(row) && "invisible")}
                  onClick={() => onChange(withBlankRow(rows.filter((other) => other.id !== row.id)))}
                >
                  <X aria-hidden />
                </Button>
              </div>
              <FieldError id={nameId} message={errors[nameId]} />
              <FieldError id={amountId} message={errors[amountId]} />
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-baseline justify-between mx-4 gap-x-2 border-t border-foreground py-3 font-semibold tabular-nums">
        <span className="text-sm">Gjithsej</span>
        <span className="text-2xl tracking-tight">
          {totalCents ? sign : ""}
          <Amount cents={totalCents} />
        </span>
      </div>
    </section>
  );
}
