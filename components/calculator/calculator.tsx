"use client";

import { useEffect, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { FileDown, Plus, Printer, RotateCw, Save, Scale } from "lucide-react";
import { toast } from "sonner";
import { AmountCard } from "@/components/calculator/amount-card";
import { ArkaFormula } from "@/components/calculator/arka-formula";
import { CashSection } from "@/components/calculator/cash-section";
import { differenceLabel, differenceTone } from "@/components/calculator/difference";
import { FieldError, MoneyField } from "@/components/calculator/field";
import { Payments } from "@/components/calculator/payments";
import { PrintSheet } from "@/components/calculator/print-sheet";
import { ShiftFields } from "@/components/calculator/shift-fields";
import { Summary } from "@/components/calculator/summary";
import { ConfirmDialog, type Confirmation } from "@/components/layout/confirm-dialog";
import { PageHeader } from "@/components/layout/page-header";
import { Panel } from "@/components/layout/panel";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { calculate, difference } from "@/lib/calculations";
import { isDirty, newDraft, toRecord } from "@/lib/form";
import { formatEUR, formatSignedEUR } from "@/lib/formatting";
import {
  DEFAULT_SETTINGS,
  findRecord,
  readDraft,
  readSettings,
  saveRecord,
  subscribe,
  writeDraft,
} from "@/lib/storage";
import { cn } from "@/lib/utils";
import { REQUIRED, formToInput, validateForm } from "@/lib/validations";
import type { Draft, ReconciliationForm } from "@/types/reconciliation";

/** Enter / Down goes to the next number field, Up to the previous one. */
function moveBetweenNumbers(event: KeyboardEvent<HTMLElement>) {
  const target = event.target as HTMLElement;
  if (!target.matches("input[data-count]")) return;
  const step = event.key === "Enter" || event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
  if (!step) return;
  event.preventDefault();
  const inputs = [...event.currentTarget.querySelectorAll<HTMLInputElement>("input[data-count]")];
  inputs[inputs.indexOf(target as HTMLInputElement) + step]?.focus();
}

function printSheet(form: ReconciliationForm) {
  // Browsers suggest the page title as the PDF file name.
  const title = document.title;
  document.title = ["VPD Center", form.date, form.register, form.employee].filter(Boolean).join(" - ");
  window.addEventListener("afterprint", () => (document.title = title), { once: true });
  window.print();
}

/** Set just before reloading, so the message can be shown once the page is back. */
const REFRESHED_KEY = "vpd.refreshed";

/** Clears the sheet and reloads. Saved sheets are not touched. */
function refreshPage() {
  try {
    writeDraft(newDraft(readSettings()));
  } catch {
    toast.error("Nuk u rifreskua: shfletuesi nuk e pranoi ndryshimin.");
    return;
  }
  try {
    sessionStorage.setItem(REFRESHED_KEY, "1");
  } catch {
    // Reloads without the message.
  }
  window.location.reload();
}

export function Calculator() {
  const settings = useSyncExternalStore(subscribe, readSettings, () => DEFAULT_SETTINGS);
  const [draft, setDraft] = useState<Draft>(readDraft);
  const [attempted, setAttempted] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  useEffect(() => {
    try {
      writeDraft(draft);
    } catch {
      toast.error("Shfletuesi nuk po i ruan të dhënat. Printo para se ta mbyllësh faqen.", {
        id: "draft-failed",
      });
    }
  }, [draft]);

  useEffect(() => {
    try {
      if (!sessionStorage.getItem(REFRESHED_KEY)) return;
      sessionStorage.removeItem(REFRESHED_KEY);
    } catch {
      return;
    }
    toast.success("Faqja u rifreskua");
  }, []);

  const { form, recordId } = draft;
  const dirty = isDirty(draft);
  const input = formToInput(form);
  const totals = calculate(input);
  // Early records may hold an ARKA that the current formula does not reproduce.
  const saved = findRecord(recordId);
  const earlierArka =
    saved && difference(saved.arkaCents, calculate(saved).arkaCents) !== 0 ? saved.arkaCents : null;
  const allErrors = validateForm(form).errors ?? {};
  // "Required" only appears once the user has tried to save.
  const errors = Object.fromEntries(
    Object.entries(allErrors).filter(([, message]) => attempted || message !== REQUIRED),
  );

  const update = (patch: Partial<ReconciliationForm>) =>
    setDraft((d) => ({ ...d, form: { ...d.form, ...patch } }));

  function save() {
    const { values } = validateForm(form);
    if (!values) {
      setAttempted(true);
      toast.error("Nuk u ruajt. Kontrollo fushat e shënuara me të kuqe.");
      setTimeout(() => document.querySelector<HTMLElement>("main [aria-invalid=true]")?.focus());
      return;
    }
    const record = toRecord(values, findRecord(recordId), recordId ?? undefined);
    try {
      saveRecord(record);
    } catch {
      toast.error("Nuk u ruajt: shfletuesi nuk e pranoi. Printoje ose liro hapësirë.");
      return;
    }
    setAttempted(false);
    setDraft({ form, baseline: form, recordId: record.id });
    toast.success(recordId ? "Ndryshimet u ruajtën" : "Barazimi u ruajt");
  }

  function startNew() {
    const reset = () => {
      setDraft(newDraft(readSettings()));
      setAttempted(false);
      document.getElementById("employee")?.focus();
      toast.success("Filloi një barazim i ri");
    };
    if (!dirty) return reset();
    setConfirmation({
      title: "Të fshihen të dhënat e paruajtura?",
      description: "Ky barazim ka të dhëna që nuk janë ruajtur në Historik.",
      action: "Fshi dhe fillo të ri",
      onConfirm: reset,
    });
  }

  function refresh() {
    if (!dirty) return refreshPage();
    setConfirmation({
      title: "Të fshihen të dhënat e paruajtura?",
      description: "Rifreskimi i zbraz të gjitha fushat. Ky barazim nuk është ruajtur në Historik.",
      action: "Fshi dhe rifresko",
      onConfirm: refreshPage,
    });
  }

  const diff = totals.differenceCents;
  const status = dirty ? "Ndryshime të paruajtura" : recordId ? "I ruajtur" : "Barazim i ri";

  const saveBar = (
    <>
      <p className="text-xs text-muted-foreground">
        DIFERENCA
        <span className={cn("block text-xl leading-tight font-semibold tabular-nums", differenceTone(diff))}>
          {formatSignedEUR(diff)}
        </span>
      </p>
      <Button size="lg" className="min-w-32" onClick={save} disabled={!!recordId && !dirty}>
        <Save aria-hidden /> {recordId ? "Ruaj ndryshimet" : "Ruaj"}
      </Button>
    </>
  );

  return (
    <>
      <div className="mx-auto max-w-[78rem] px-4 pt-6 pb-4 sm:px-8 sm:pt-8 xl:pb-8 print:hidden" onKeyDown={moveBetweenNumbers}>
        <PageHeader
          title={recordId ? "Barazim i ruajtur" : "Barazimi i arkave"}
          titleAction={
            <Button
              variant="outline"
              size="icon"
              aria-label="Rifresko faqen"
              title="Rifresko faqen"
              onClick={refresh}
            >
              <RotateCw className="text-primary" aria-hidden />
            </Button>
          }
          description={<span role="status">{status}</span>}
        >
          <Button size="lg" onClick={startNew}>
            <Plus aria-hidden /> Barazim i ri
          </Button>
        </PageHeader>

        {/* On phones the bottom belongs to the menu, so saving stays at the top. */}
        <div className="sticky top-0 z-10 -mx-4 mb-6 flex items-center justify-between gap-3 border-y bg-background px-4 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 sm:-mx-8 sm:px-8 md:hidden">
          {saveBar}
        </div>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="min-w-0 space-y-6">
            <ShiftFields form={form} employees={settings.employees} registers={settings.registers} errors={errors} onChange={update} />

            <div className="grid items-start gap-6 lg:grid-cols-2">
              {(["cash1", "cash2"] as const).map((key) => (
                <CashSection
                  key={key}
                  name={key}
                  label={settings.sectionLabels[key]}
                  section={form[key]}
                  totals={totals[key]}
                  errors={errors}
                  onChange={(section) => update({ [key]: section })}
                />
              ))}
            </div>

            <Payments
              payments={form.payments}
              amounts={input.payments}
              totalCents={totals.paymentsCents}
              errors={errors}
              onChange={(payments) => update({ payments })}
            />

            <div className="grid gap-6 lg:grid-cols-3 lg:gap-4">
              {(
                [
                  ["fatura", "FATURA", "add", totals.faturaCents],
                  ["kthimet", "KTHIMET", "add", totals.kthimetCents],
                  ["paFatur", "PA FATUR", "subtract", totals.paFaturCents],
                ] as const
              ).map(([key, label, effect, totalCents]) => (
                <AmountCard
                  key={key}
                  name={key}
                  label={label}
                  effect={effect}
                  rows={form[key]}
                  totalCents={totalCents}
                  errors={errors}
                  onChange={(rows) => update({ [key]: rows })}
                />
              ))}
            </div>

            <Panel title="VPD CENTER" icon={Scale}>
              {earlierArka !== null && (
                <p role="note" className="mb-6 rounded-lg border border-foreground px-4 py-3 text-sm">
                  Ky barazim u ruajt më herët me ARKA {formatEUR(earlierArka)}. Me formulën e tanishme del
                  ndryshe. Vlera e ruajtur ndryshon vetëm nëse i ruan ndryshimet.
                </p>
              )}
              <ArkaFormula totals={totals} labels={settings.sectionLabels} />
              <div className="grid items-start gap-5 border-t py-6 sm:grid-cols-3">
                <div>
                  <p className="mb-1.5 text-sm leading-none font-medium">ARKA</p>
                  <output className="flex h-11 items-center justify-end rounded-lg bg-muted px-3 text-lg font-semibold tabular-nums">
                    {formatEUR(totals.arkaCents)}
                  </output>
                  <p className="mt-1 text-xs text-muted-foreground">Llogaritet automatikisht</p>
                </div>
                <MoneyField
                  id="sistemi"
                  label="SISTEMI"
                  className="h-11 font-semibold md:text-lg"
                  value={form.sistemi}
                  error={errors.sistemi}
                  onValueChange={(sistemi) => update({ sistemi })}
                />
                <div className="sm:text-right">
                  <p className="text-sm font-medium">DIFERENCA</p>
                  <output
                    htmlFor="sistemi"
                    className={cn("block text-3xl font-semibold tracking-tight tabular-nums", differenceTone(diff))}
                  >
                    {formatSignedEUR(diff)}
                  </output>
                  <p className="text-xs">{differenceLabel(diff)}</p>
                </div>
              </div>
              <div className="border-t pt-6">
                <Label htmlFor="notes" className="mb-1.5">Shënime (opsionale)</Label>
                <Textarea
                  id="notes"
                  rows={2}
                  value={form.notes}
                  aria-invalid={errors.notes ? true : undefined}
                  aria-describedby={errors.notes ? "notes-error" : undefined}
                  onChange={(e) => update({ notes: e.target.value })}
                />
                <FieldError id="notes" message={errors.notes} />
              </div>
            </Panel>
          </div>

          <div className="space-y-3 xl:sticky xl:top-8">
            <Summary input={input} totals={totals} labels={settings.sectionLabels} />
            <div className="grid grid-cols-2 gap-2">
              <Button size="lg" className="col-span-2 hidden xl:inline-flex" onClick={save} disabled={!!recordId && !dirty}>
                <Save aria-hidden /> {recordId ? "Ruaj ndryshimet" : "Ruaj"}
              </Button>
              <Button variant="outline" className="px-3" onClick={() => printSheet(form)}>
                <Printer aria-hidden /> Printo
              </Button>
              <Button
                variant="outline"
                className="px-3"
                title="Te printeri zgjidh “Save as PDF”"
                onClick={() => printSheet(form)}
              >
                <FileDown aria-hidden /> Ruaj si PDF
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Për PDF, zgjidh “Save as PDF” si printer në dritaren e printimit.
            </p>
          </div>
        </div>

        <div className="sticky bottom-0 z-10 -mx-4 mt-6 -mb-4 hidden items-center justify-between gap-3 border-t bg-background px-4 py-3 sm:-mx-8 sm:px-8 md:flex xl:hidden">
          {saveBar}
        </div>
      </div>

      <PrintSheet
        form={form}
        totals={totals}
        input={input}
        labels={settings.sectionLabels}
      />
      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
    </>
  );
}
