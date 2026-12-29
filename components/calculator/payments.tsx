import { CreditCard, X } from "lucide-react";
import { FieldError, MoneyInput, TextInput } from "@/components/calculator/field";
import { Panel } from "@/components/layout/panel";
import { Amount } from "@/components/ui/number-flow-trading";
import { Button } from "@/components/ui/button";
import { METHOD_ROW } from "@/lib/form";
import type { FormErrors } from "@/lib/validations";
import type { MaybeCents, PaymentForm } from "@/types/reconciliation";

/** One field per bank; each takes a sum such as 2.81+18.99+22.8. */
export function Payments({
  payments,
  amounts,
  totalCents,
  errors,
  onChange,
}: {
  payments: PaymentForm[];
  /** The total of each payment, in the same order. */
  amounts: { amountCents: MaybeCents }[];
  totalCents: MaybeCents;
  errors: FormErrors;
  onChange: (payments: PaymentForm[]) => void;
}) {
  const update = (id: string, patch: Partial<PaymentForm>) =>
    onChange(payments.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  return (
    <Panel title="Pagesat" icon={CreditCard}>
      <div className="grid gap-x-8 gap-y-4 pb-6 md:grid-cols-2">
        {payments.map((payment, i) => {
          const amountId = `payments.${i}.amount`;
          const nameId = `payments.${i}.name`;
          return (
            <div key={payment.id}>
              {payment.id.startsWith(METHOD_ROW) ? (
                <label htmlFor={amountId} className="mb-1.5 block text-sm font-medium">{payment.name}</label>
              ) : (
                // Only in earlier calculations, which could have payments added by hand.
                <div className="mb-1.5 flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <TextInput
                      id={nameId}
                      aria-label="Emri i pagesës"
                      placeholder="Emri i pagesës"
                      value={payment.name}
                      error={errors[nameId]}
                      onValueChange={(name) => update(payment.id, { name })}
                    />
                    <FieldError id={nameId} message={errors[nameId]} />
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Hiq ${payment.name || "pagesën"}`}
                    onClick={() => onChange(payments.filter((p) => p.id !== payment.id))}
                  >
                    <X aria-hidden />
                  </Button>
                </div>
              )}
              {/* Phone number pads have no "+". Focus must not select the text, or
                  the next key would replace the whole sum. */}
              <MoneyInput
                id={amountId}
                aria-label={`Shumat ${payment.name || "e pagesës"}`}
                inputMode="text"
                placeholder="2.81+18.99+22.80"
                className="text-left"
                onFocus={undefined}
                onBlur={undefined}
                value={payment.amount}
                error={errors[amountId]}
                onValueChange={(amount) => update(payment.id, { amount })}
              />
              <FieldError id={amountId} message={errors[amountId]} />
            </div>
          );
        })}
      </div>
      <dl className="flex flex-wrap items-end gap-x-8 gap-y-3 border-t border-foreground pt-4 tabular-nums">
        {payments.map((payment, i) => (
          <div key={payment.id} className="min-w-0">
            <dt className="truncate text-sm text-muted-foreground">Totali {payment.name}</dt>
            <dd className="mt-0.5 text-lg font-medium"><Amount cents={amounts[i].amountCents} /></dd>
          </div>
        ))}
        <div className="ml-auto min-w-0 text-right">
          <dt className="truncate text-sm font-medium">
            Gjithsej {payments.map((p) => p.name).filter(Boolean).join(" + ")}
          </dt>
          <dd className="mt-0.5 text-2xl leading-7 font-semibold tracking-tight"><Amount cents={totalCents} /></dd>
        </div>
      </dl>
    </Panel>
  );
}
