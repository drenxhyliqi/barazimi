"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { Banknote, CreditCard, Plus, Store, Users, X, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Panel } from "@/components/layout/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { employeeNames } from "@/lib/statistics";
import { DEFAULT_SETTINGS, readRecords, readSettings, subscribe, writeSettings, type RecordsState } from "@/lib/storage";
import type { SectionKey, Settings } from "@/types/reconciliation";

const EMPTY: RecordsState = { records: [], unreadable: 0 };

function store(settings: Settings) {
  try {
    writeSettings(settings);
    toast.success("Cilësimet u ruajtën", { id: "settings" });
  } catch {
    toast.error("Nuk u ruajt: shfletuesi nuk e pranoi ndryshimin.");
  }
}

function NameList({
  title,
  icon,
  hint,
  itemLabel,
  items,
  suggestions = [],
  onChange,
}: {
  title: string;
  icon: LucideIcon;
  hint: string;
  itemLabel: string;
  items: string[];
  /** Names to add with one press. */
  suggestions?: string[];
  onChange: (items: string[]) => void;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const inputId = `new-${itemLabel.replace(/\s/g, "-")}`;

  function add(event: FormEvent) {
    event.preventDefault();
    const value = name.trim();
    if (!value) return setError("Shkruaj një emër");
    if (items.some((item) => item.toLowerCase() === value.toLowerCase())) {
      return setError("Është tashmë në listë");
    }
    onChange([...items, value]);
    setName("");
    setError("");
  }

  return (
    <Panel title={title} icon={icon}>
      {items.length === 0 && <p className="pb-5 text-sm text-muted-foreground">Ende nuk ka asnjë.</p>}
      <ul className={items.length > 0 ? "-mt-3 divide-y" : "hidden"}>
        {items.map((item) => (
          <li key={item} className="flex items-center justify-between gap-2 py-2 text-sm font-medium">
            <span className="min-w-0 truncate">{item}</span>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Hiq ${item}`}
              onClick={() => onChange(items.filter((other) => other !== item))}
            >
              <X aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="border-t pt-5">
        <Label htmlFor={inputId} className="mb-1.5">Shto {itemLabel}</Label>
        <div className="flex gap-2">
          <Input
            id={inputId}
            value={name}
            maxLength={40}
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby={`${inputId}-hint`}
            onChange={(e) => {
              setName(e.target.value);
              setError("");
            }}
          />
          <Button type="submit" variant="outline" className="h-10"><Plus aria-hidden /> Shto</Button>
        </div>
        <p id={`${inputId}-hint`} className={`mt-2 text-xs ${error ? "text-destructive" : "text-muted-foreground"}`}>
          {error || hint}
        </p>
      </form>
      {suggestions.length > 0 && (
        <div className="mt-5 border-t pt-4">
          <p className="mb-2.5 text-xs text-muted-foreground">Nga historiku, ende të paregjistruar:</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((suggestion) => (
              <Button
                key={suggestion}
                variant="outline"
                size="sm"
                className="max-w-full pointer-coarse:h-10"
                aria-label={`Regjistro ${suggestion}`}
                onClick={() => onChange([...items, suggestion])}
              >
                <Plus aria-hidden /> <span className="truncate">{suggestion}</span>
              </Button>
            ))}
          </div>
        </div>
      )}
    </Panel>
  );
}

function LabelField({ id, label, value, onSave }: {
  id: SectionKey;
  label: string;
  value: string;
  onSave: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  return (
    <div>
      <Label htmlFor={id} className="mb-1.5">{label}</Label>
      <Input
        id={id}
        value={text}
        maxLength={40}
        autoComplete="off"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        onBlur={() => {
          const next = text.trim() || DEFAULT_SETTINGS.sectionLabels[id];
          setText(next);
          if (next !== value) onSave(next);
        }}
      />
    </div>
  );
}

export function SettingsView() {
  const settings = useSyncExternalStore(subscribe, readSettings, () => DEFAULT_SETTINGS);
  const { records } = useSyncExternalStore(subscribe, readRecords, () => EMPTY);
  const saveLabel = (key: SectionKey) => (value: string) =>
    store({ ...settings, sectionLabels: { ...settings.sectionLabels, [key]: value } });

  return (
    <div className="mx-auto max-w-[78rem] px-4 py-6 sm:py-8 sm:px-8">
      <PageHeader title="Cilësimet" description="Ndryshimet ruhen automatikisht." />
      <div className="max-w-4xl space-y-6">
        <Panel title="Emrat e numërimeve" icon={Banknote}>
          <div className="grid gap-4 sm:grid-cols-2">
            <LabelField key={`cash1-${settings.sectionLabels.cash1}`} id="cash1" label="Numërimi i parë" value={settings.sectionLabels.cash1} onSave={saveLabel("cash1")} />
            <LabelField key={`cash2-${settings.sectionLabels.cash2}`} id="cash2" label="Numërimi i dytë" value={settings.sectionLabels.cash2} onSave={saveLabel("cash2")} />
          </div>
        </Panel>
        <div className="grid items-start gap-6 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
          <NameList
            title="Arkatarët"
            icon={Users}
            itemLabel="arkatar"
            hint="Te kalkulatori zgjidhen nga lista ose duke shkruar shkronjat e para. Barazimet e ruajtura nuk ndryshojnë."
            items={settings.employees}
            suggestions={employeeNames(records, settings.employees).slice(settings.employees.length)}
            onChange={(employees) => store({ ...settings, employees })}
          />
          <NameList
            title="Arkat"
            icon={Store}
            itemLabel="arkë"
            hint="Barazimet e ruajtura e mbajnë arkën e tyre."
            items={settings.registers}
            onChange={(registers) => store({ ...settings, registers })}
          />
          <NameList
            title="Mënyrat e pagesës"
            icon={CreditCard}
            itemLabel="mënyrë pagese"
            hint="Përdoren për barazimet e reja. Të ruajturat nuk ndryshojnë."
            items={settings.paymentMethods}
            onChange={(paymentMethods) => store({ ...settings, paymentMethods })}
          />
        </div>
      </div>
    </div>
  );
}
