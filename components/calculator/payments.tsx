import { CreditCard, Plus, X } from "lucide-react";
import { FieldError, MoneyInput, TextInput } from "@/components/calculator/field";
import { Panel } from "@/components/layout/panel";
import { Button } from "@/components/ui/button";
import { METHOD_ROW, blankRow } from "@/lib/form";
import { formatEUR } from "@/lib/formatting";
import type { FormErrors } from "@/lib/validations";
import type { MaybeCents, PaymentForm } from "@/types/reconciliation";

export function Payments({
  payments,
  methods,
  totalCents,
  errors,
  onChange,
}: {
  payments: PaymentForm[];
  /** From Settings, offered as one-tap choices on added rows. */
  methods: string[];
  totalCents: MaybeCents;
  errors: FormErrors;
  onChange: (payments: PaymentForm[]) => void;
}) {
  const update = (id: string, patch: Partial<PaymentForm>) =>
    onChange(payments.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  return (
    <Panel
      title="Pagesat"
      icon={CreditCard}
      action={
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onChange([...payments, blankRow()])}
        >
          <Plus aria-hidden /> Shto pagesë
        </Button>
      }
    >
      <div className="grid items-start gap-x-8 gap-y-2 p-4 lg:grid-cols-2">
        {payments.map((payment, i) => {
          const amountId = `payments.${i}.amount`;
          const nameId = `payments.${i}.name`;
          const fixed = payment.id.startsWith(METHOD_ROW);
          return (
            <div key={payment.id} className="flex items-start gap-2">
              {fixed ? (
                <label htmlFor={amountId} className="min-w-0 flex-1 truncate py-1.5 text-sm font-medium">{payment.name}</label>
              ) : (
                <div className="min-w-0 flex-1">
                  <TextInput
                    id={nameId}
                    aria-label="Emri i pagesës"
                    placeholder="Emri i furnitorit"
                    autoFocus={!payment.name && !payment.amount}
                    value={payment.name}
                    error={errors[nameId]}
                    onValueChange={(name) => update(payment.id, { name })}
                  />
                  <FieldError id={nameId} message={errors[nameId]} />
                  {!payment.name && methods.length > 0 && (
                    <div role="group" aria-label="Zgjidh bankën" className="mt-1.5 flex flex-wrap gap-1.5">
                      {methods.map((method) => (
                        <Button
                          key={method}
                          variant="outline"
                          size="sm"
                          className="border-primary/40 bg-primary/5 text-primary hover:bg-primary/10 hover:text-primary"
                          onClick={() => {
                            update(payment.id, { name: method });
                            document.getElementById(amountId)?.focus();
                          }}
                        >
                          {method}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <div className="w-40 shrink-0">
                <MoneyInput
                  id={amountId}
                  aria-label={`Shuma ${payment.name || "e pagesës"}`}
                  value={payment.amount}
                  error={errors[amountId]}
                  onValueChange={(amount) => update(payment.id, { amount })}
                />
                <FieldError id={amountId} message={errors[amountId]} />
              </div>
              {!fixed && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Hiq ${payment.name || "pagesën"}`}
                  onClick={() => onChange(payments.filter((p) => p.id !== payment.id))}
                >
                  <X aria-hidden />
                </Button>
              )}
            </div>
          );
        })}
      </div>
      <div className="flex justify-between rounded-b-lg border-t bg-primary/8 px-4 py-3 text-sm font-semibold text-primary tabular-nums">
        <span>Totali i pagesave</span>
        <span>{formatEUR(totalCents)}</span>
      </div>
    </Panel>
  );
}
