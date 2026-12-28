import { X } from "lucide-react";
import { FieldError, MoneyInput, TextInput } from "@/components/calculator/field";
import { Button } from "@/components/ui/button";
import { isEmptyRow, withBlankRow } from "@/lib/form";
import { formatEUR } from "@/lib/formatting";
import { cn } from "@/lib/utils";
import type { FormErrors } from "@/lib/validations";
import type { MaybeCents, PaymentForm } from "@/types/reconciliation";

const EFFECTS = {
  add: {
    sign: "+",
    text: "Shtohet te ARKA",
    badge: "bg-positive text-white",
    surface: "bg-positive/10",
    total: "text-positive",
  },
  subtract: {
    sign: "−",
    text: "Zbritet nga ARKA",
    badge: "bg-destructive text-white",
    surface: "bg-destructive/10",
    total: "text-destructive",
  },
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
  const { sign, text, badge, surface, total } = EFFECTS[effect];
  const update = (id: string, patch: Partial<PaymentForm>) =>
    onChange(withBlankRow(rows.map((row) => (row.id === id ? { ...row, ...patch } : row))));

  return (
    <section aria-label={label} className="flex flex-col overflow-hidden rounded-lg border bg-background">
      <div className={cn("flex items-center gap-3 border-b px-3 py-3", surface)}>
        <span
          aria-hidden
          className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-lg font-bold", badge)}
        >
          {sign}
        </span>
        <div className="min-w-0">
          <h2 className="text-base leading-tight font-semibold">{label}</h2>
          <p className="text-xs">{text}</p>
        </div>
      </div>

      <div
        className="flex-1 space-y-2 p-3"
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
              <div className="flex items-center gap-1.5">
                <TextInput
                  id={nameId}
                  aria-label={`${label} ${i + 1}, përshkrimi (opsional)`}
                  placeholder="Shënim"
                  className="flex-1 px-2"
                  value={row.name}
                  error={errors[nameId]}
                  onValueChange={(value) => update(row.id, { name: value })}
                />
                <div className="w-32 shrink-0 lg:w-26">
                  <MoneyInput
                    id={amountId}
                    aria-label={`${label} ${i + 1}, shuma`}
                    value={row.amount}
                    error={errors[amountId]}
                    onValueChange={(amount) => update(row.id, { amount })}
                  />
                </div>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Fshi ${label} ${i + 1}`}
                  className={cn(isEmptyRow(row) && "invisible")}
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

      <div className={cn("flex items-baseline justify-between border-t px-3 py-2.5 font-semibold tabular-nums", surface)}>
        <span className="text-sm">Gjithsej</span>
        <span className={cn("text-lg", total)}>
          {totalCents ? sign : ""}
          {formatEUR(totalCents)}
        </span>
      </div>
    </section>
  );
}
