"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Copy, Download, FileSpreadsheet, Trash2, TriangleAlert, Upload } from "lucide-react";
import { toast } from "sonner";
import { differenceAlert } from "@/components/calculator/difference";
import { ConfirmDialog, type Confirmation } from "@/components/layout/confirm-dialog";
import { PageHeader } from "@/components/layout/page-header";
import { useSyncStatus } from "@/components/layout/sync-status";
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
import { SYNC_TEXT, sync } from "@/lib/sync";
import { cn } from "@/lib/utils";
import type { Draft, ReconciliationRecord } from "@/types/reconciliation";

/** Rows shown at first, and added with each press of "Shfaq më shumë". */
const PAGE = 50;

function Difference({ cents }: { cents: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-2.5 py-0.5 font-semibold whitespace-nowrap text-primary-foreground">
      {differenceAlert(cents) && <TriangleAlert className="size-4" aria-label="Kujdes, mbi €2" />}
      {cents === 0 ? "E barazuar" : formatSignedEUR(cents)}
    </span>
  );
}

const EMPTY: RecordsState = { records: [], unreadable: 0 };

export function HistoryView() {
  const router = useRouter();
  const { records, unreadable } = useSyncExternalStore(subscribe, readRecords, () => EMPTY);
  const settings = useSyncExternalStore(subscribe, readSettings, () => DEFAULT_SETTINGS);
  const syncStatus = useSyncStatus();
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [exporting, setExporting] = useState(false);
  const [limit, setLimit] = useState(PAGE);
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

  const shown = visible.slice(0, limit);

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
      description: "Te Barazimi ka të dhëna të paruajtura. Hapja e këtij barazimi i zëvendëson ato.",
      action: "Fshi dhe hap",
      onConfirm: go,
    });
  }

  const openRecord = (record: ReconciliationRecord) =>
    openInCalculator(draftFromRecord(record), `U hap barazimi: ${record.employee}, ${formatDate(record.date)}`);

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

  function rowActions(record: ReconciliationRecord) {
    const who = `${record.employee}, ${formatDate(record.date)}`;
    return (
      <div className="flex justify-end gap-1">
        <Button variant="ghost" size="sm" className="pointer-coarse:h-10" onClick={() => openRecord(record)}>
          Hap
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          className="pointer-coarse:size-10"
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
          className="pointer-coarse:size-10"
          title="Fshi"
          aria-label={`Fshi ${who}`}
          onClick={() => askDelete(record)}
        >
          <Trash2 aria-hidden />
        </Button>
      </div>
    );
  }

  function download(file: Blob, name: string) {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const amount = `${records.length} ${records.length === 1 ? "barazim" : "barazime"}`;

  async function exportExcel() {
    setExporting(true);
    try {
      // Loaded only when needed.
      const [{ default: writeExcelFile }, { EXCEL_FONT, excelSheets }] = await Promise.all([
        import("write-excel-file/browser"),
        import("@/lib/excel"),
      ]);
      const file = await writeExcelFile(excelSheets(records, settings), EXCEL_FONT).toBlob();
      download(file, `vpd-center-barazimet-${todayISO()}.xlsx`);
      toast.success(`Excel u eksportua: ${amount}`);
    } catch (error) {
      console.error(error);
      toast.error("Eksporti në Excel dështoi. Provo përsëri.");
    } finally {
      setExporting(false);
    }
  }

  /** The file that "Importo" reads. */
  function exportBackup() {
    download(new Blob([createBackup(records)], { type: "application/json" }), `vpd-center-kopje-${todayISO()}.json`);
    toast.success(`Kopja rezervë u shkarkua: ${amount}`);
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
    <div className="mx-auto max-w-[78rem] px-4 py-6 sm:py-8 sm:px-8">
      <PageHeader title="Historiku" description={`${records.length} të ruajtura`}>
        <Button variant="outline" onClick={() => fileInput.current?.click()}>
          <Upload aria-hidden /> Importo
        </Button>
        <Button variant="outline" onClick={exportBackup} disabled={records.length === 0}>
          <Download aria-hidden /> Kopje rezervë
        </Button>
        <Button onClick={() => void exportExcel()} disabled={records.length === 0 || exporting}>
          <FileSpreadsheet aria-hidden /> Eksporto në Excel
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

      {/* Only when something is wrong: these records are not in the database yet. */}
      {(syncStatus === "failed" || syncStatus === "local") && (
        <div role="alert" className="mb-6 flex items-center gap-2.5 rounded-lg border bg-card px-4 py-3 text-sm">
          <TriangleAlert className="size-6 shrink-0 text-primary" aria-hidden />
          <span>{SYNC_TEXT[syncStatus]}</span>
          <Button variant="outline" size="sm" className="ml-auto" onClick={() => void sync()}>
            Provo përsëri
          </Button>
        </div>
      )}
      {unreadable > 0 && (
        <p role="alert" className="mb-6 rounded-lg border border-destructive/40 bg-background px-4 py-3 text-sm text-destructive">
          Disa të dhëna nuk u lexuan dhe nuk shfaqen ({unreadable}). Origjinali ruhet në këtë shfletues.
        </p>
      )}

      <div className="mb-5 grid grid-cols-2 items-end gap-3 sm:flex">
        <div className="col-span-2 sm:w-64">
          <Label htmlFor="search" className="mb-1.5">Arkatari</Label>
          <Input id="search" type="search" placeholder="Kërko sipas emrit" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="from" className="mb-1.5">Nga data</Label>
          <Input id="from" type="date" className="max-[379px]:px-2 max-[379px]:text-sm" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="to" className="mb-1.5">Deri më</Label>
          <Input id="to" type="date" className="max-[379px]:px-2 max-[379px]:text-sm" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </div>
        {filtering && (
          <Button variant="ghost" className="h-10" onClick={() => { setSearch(""); setFrom(""); setTo(""); }}>
            Pastro filtrat
          </Button>
        )}
      </div>

      {/* A table needs room for seven columns; below that each record is a card. */}
      {shown.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:hidden">
          {shown.map((record) => {
            const totals = calculate(record);
            return (
              <li key={record.id} className="min-w-0 rounded-lg border bg-card p-4 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{record.employee}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {record.register} · {formatDate(record.date)}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatShift(record.shiftStart, record.shiftEnd)}
                    </p>
                  </div>
                  <Difference cents={difference(record.arkaCents, record.sistemiCents) ?? 0} />
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-3 border-t pt-3 tabular-nums">
                  <div className="min-w-0">
                    <dt className="truncate text-xs text-muted-foreground">{settings.sectionLabels.cash1}</dt>
                    <dd className="mt-0.5 font-medium">{formatEUR(totals.cash1.totalCents)}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="truncate text-xs text-muted-foreground">{settings.sectionLabels.cash2}</dt>
                    <dd className="mt-0.5 font-medium">{formatEUR(totals.cash2.totalCents)}</dd>
                  </div>
                </dl>
                <div className="mt-2 -mr-2 -mb-2 flex items-center justify-between gap-2">
                  <p className="min-w-0 truncate text-xs text-muted-foreground">
                    {record.savedBy && `Ruajtur nga ${record.savedBy.split("@")[0]}`}
                  </p>
                  {rowActions(record)}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className={cn("relative overflow-x-auto rounded-lg border bg-card", shown.length > 0 && "hidden xl:block")}>
        {visible.length === 0 ? (
          <p className="px-4 py-20 text-center text-sm text-muted-foreground">
            {records.length === 0
              ? "Ende nuk ka asgjë të ruajtur. Barazimet që ruan te Barazimi shfaqen këtu."
              : "Asnjë barazim nuk përputhet me filtrat."}
          </p>
        ) : (
          <table className="w-full text-sm whitespace-nowrap tabular-nums">
            <thead>
              <tr className="border-b bg-muted text-left text-xs text-muted-foreground [&>th]:px-3 [&>th]:py-3.5 [&>th]:font-normal">
                <th scope="col">Arkatari</th>
                <th scope="col">Arka</th>
                <th scope="col">Data</th>
                <th scope="col" className="text-right">{settings.sectionLabels.cash1}</th>
                <th scope="col" className="text-right">{settings.sectionLabels.cash2}</th>
                <th scope="col" className="text-right">Diferenca</th>
                <th scope="col">Ruajtur nga</th>
                <th scope="col"><span className="sr-only">Veprime</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((record) => {
                const totals = calculate(record);
                // The saved ARKA, which may have been typed by hand in early records.
                const diff = difference(record.arkaCents, record.sistemiCents);
                const who = `${record.employee}, ${formatDate(record.date)}`;
                return (
                  <tr key={record.id} className="border-b last:border-0 transition-colors hover:bg-muted/50 [&>td]:px-3 [&>td]:py-3">
                    <td>
                      <button
                        type="button"
                        className="max-w-44 truncate rounded font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                        aria-label={`Hap ${who}`}
                        onClick={() => openRecord(record)}
                      >
                        {record.employee}
                      </button>
                    </td>
                    <td>{record.register}</td>
                    <td>
                      {formatDate(record.date)}
                      <span className="block text-xs text-muted-foreground">{formatShift(record.shiftStart, record.shiftEnd)}</span>
                    </td>
                    <td className="text-right">{formatEUR(totals.cash1.totalCents)}</td>
                    <td className="text-right">{formatEUR(totals.cash2.totalCents)}</td>
                    <td className="text-right">
                      <Difference cents={diff ?? 0} />
                    </td>
                    <td className="max-w-28 truncate text-muted-foreground" title={record.savedBy}>
                      {record.savedBy?.split("@")[0] ?? "–"}
                    </td>
                    <td>
                      {rowActions(record)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {visible.length > limit && (
        <div className="mt-5 flex flex-col items-center gap-2">
          <Button variant="outline" onClick={() => setLimit(limit + PAGE)}>Shfaq më shumë</Button>
          <p className="text-xs text-muted-foreground">{shown.length} nga {visible.length}</p>
        </div>
      )}
      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
    </div>
  );
}
