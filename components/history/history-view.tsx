"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Copy, Download, HardDrive, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { differenceSurface, differenceTone } from "@/components/calculator/difference";
import { ConfirmDialog, type Confirmation } from "@/components/layout/confirm-dialog";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { calculate, difference } from "@/lib/calculations";
import { draftFromCopy, draftFromRecord, isDirty } from "@/lib/form";
import { formatDate, formatEUR, formatShift, formatSignedEUR, todayISO } from "@/lib/formatting";
import {
  DEFAULT_SETTINGS,
  createBackup,
  deleteRecord,
  importBackup,
  readDraft,
  readRecords,
  readSettings,
  subscribe,
  writeDraft,
  type RecordsState,
} from "@/lib/storage";
import { cn } from "@/lib/utils";
import type { Draft, ReconciliationRecord } from "@/types/reconciliation";

const EMPTY: RecordsState = { records: [], unreadable: 0 };

export function HistoryView() {
  const router = useRouter();
  const { records, unreadable } = useSyncExternalStore(subscribe, readRecords, () => EMPTY);
  const settings = useSyncExternalStore(subscribe, readSettings, () => DEFAULT_SETTINGS);
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const query = search.trim().toLocaleLowerCase();
  const filtering = Boolean(query || from || to);
  const visible = records
    .filter(
      (r) =>
        r.employee.toLocaleLowerCase().includes(query) &&
        (!from || r.date >= from) &&
        (!to || r.date <= to),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  /** Loads into the calculator, asking first if that would drop unsaved entries. */
  function openInCalculator(draft: Draft, message?: string) {
    const go = () => {
      try {
        writeDraft(draft);
      } catch {
        toast.error("Nuk u hap: shfletuesi nuk pranoi t’i ruajë të dhënat.");
        return;
      }
      if (message) toast.info(message);
      router.push("/");
    };
    if (!isDirty(readDraft())) return go();
    setConfirmation({
      title: "Të fshihen të dhënat e paruajtura?",
      description: "Kalkulatori ka të dhëna të paruajtura. Hapja e këtij barazimi i zëvendëson ato.",
      action: "Fshi dhe hap",
      onConfirm: go,
    });
  }

  function askDelete(record: ReconciliationRecord) {
    setConfirmation({
      title: "Të fshihet ky barazim?",
      description: `${record.employee}, ${record.register}, ${formatDate(record.date)}. Ky veprim nuk mund të kthehet.`,
      action: "Fshi",
      onConfirm: () => {
        try {
          deleteRecord(record.id);
          toast.success("Barazimi u fshi");
        } catch {
          toast.error("Nuk u fshi: shfletuesi nuk e pranoi ndryshimin.");
        }
      },
    });
  }

  function exportFile() {
    const url = URL.createObjectURL(new Blob([createBackup(records)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `vpd-store-kopje-${todayISO()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importFile(file: File) {
    try {
      const { added, updated, unchanged } = importBackup(await file.text());
      toast.success(`Importimi përfundoi: ${added} të shtuara, ${updated} të përditësuara, ${unchanged} pa ndryshime`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Importimi dështoi. Asgjë nuk u importua.");
    }
  }

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <PageHeader title="Historiku" description={`${records.length} të ruajtura`}>
        <Button variant="outline" onClick={() => fileInput.current?.click()}>
          <Upload aria-hidden /> Importo
        </Button>
        <Button variant="outline" onClick={exportFile} disabled={records.length === 0}>
          <Download aria-hidden /> Eksporto të gjitha
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          aria-label="Skedari rezervë për import"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void importFile(file);
          }}
        />
      </PageHeader>

      <p className="mb-5 flex items-start gap-2 rounded-lg border border-[#dcc75c] bg-[#fdf8dd] px-4 py-3 text-sm text-[#5c4a04]">
        <HardDrive className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          Këto të dhëna gjenden vetëm në këtë shfletues, në këtë pajisje, jo në një bazë të përbashkët.
          Nëse pastron të dhënat e shfletuesit, ato fshihen, prandaj eksporto rregullisht një kopje.
        </span>
      </p>
      {unreadable > 0 && (
        <p role="alert" className="mb-5 rounded-lg border border-destructive/40 bg-background px-4 py-3 text-sm text-destructive">
          Disa të dhëna nuk u lexuan dhe nuk shfaqen ({unreadable}). Origjinali ruhet në këtë shfletues.
        </p>
      )}

      <div className="mb-4 grid grid-cols-2 items-end gap-3 sm:flex">
        <div className="col-span-2 sm:w-64">
          <Label htmlFor="search" className="mb-1.5">Arkatari</Label>
          <Input id="search" type="search" placeholder="Kërko sipas emrit" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="from" className="mb-1.5">Nga data</Label>
          <Input id="from" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="to" className="mb-1.5">Deri më</Label>
          <Input id="to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </div>
        {filtering && (
          <Button variant="ghost" onClick={() => { setSearch(""); setFrom(""); setTo(""); }}>
            Pastro filtrat
          </Button>
        )}
      </div>

      <div className="overflow-x-auto rounded-lg border bg-background">
        {visible.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-muted-foreground">
            {records.length === 0
              ? "Ende nuk ka asgjë të ruajtur. Barazimet që ruan te kalkulatori shfaqen këtu."
              : "Asnjë barazim nuk përputhet me filtrat."}
          </p>
        ) : (
          <table className="w-full text-sm whitespace-nowrap tabular-nums">
            <thead>
              <tr className="border-b bg-primary/5 text-left text-xs text-muted-foreground [&>th]:px-4 [&>th]:py-2.5 [&>th]:font-normal">
                <th scope="col">Arkatari</th>
                <th scope="col">Arka</th>
                <th scope="col">Data</th>
                <th scope="col">Orari</th>
                <th scope="col" className="text-right">{settings.sectionLabels.cash1}</th>
                <th scope="col" className="text-right">{settings.sectionLabels.cash2}</th>
                <th scope="col" className="text-right">Diferenca</th>
                <th scope="col"><span className="sr-only">Veprime</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((record) => {
                const totals = calculate(record);
                // The saved ARKA, which may have been typed by hand in early records.
                const diff = difference(record.arkaCents, record.sistemiCents);
                const who = `${record.employee}, ${formatDate(record.date)}`;
                return (
                  <tr key={record.id} className="border-b last:border-0 hover:bg-muted/40 [&>td]:px-4 [&>td]:py-2">
                    <td>
                      <button
                        type="button"
                        className="max-w-56 truncate rounded font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                        aria-label={`Hap ${who}`}
                        onClick={() => openInCalculator(draftFromRecord(record))}
                      >
                        {record.employee}
                      </button>
                    </td>
                    <td>{record.register}</td>
                    <td>{formatDate(record.date)}</td>
                    <td className="text-muted-foreground">{formatShift(record.shiftStart, record.shiftEnd) || "–"}</td>
                    <td className="text-right">{formatEUR(totals.cash1.totalCents)}</td>
                    <td className="text-right">{formatEUR(totals.cash2.totalCents)}</td>
                    <td className="text-right">
                      <span
                        className={cn(
                          "inline-block rounded px-2 py-0.5 font-medium",
                          differenceTone(diff),
                          differenceSurface(diff),
                        )}
                      >
                        {diff === 0 ? "E barazuar" : formatSignedEUR(diff)}
                      </span>
                    </td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openInCalculator(draftFromRecord(record))}>
                          Hap
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="Kopjo"
                          aria-label={`Kopjo ${who}`}
                          onClick={() =>
                            openInCalculator(
                              draftFromCopy(record, settings),
                              "Kopja u hap me datën e sotme. Ende nuk është ruajtur.",
                            )
                          }
                        >
                          <Copy aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="Fshi"
                          aria-label={`Fshi ${who}`}
                          onClick={() => askDelete(record)}
                        >
                          <Trash2 aria-hidden />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
    </div>
  );
}
