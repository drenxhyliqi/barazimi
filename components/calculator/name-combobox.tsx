"use client";

import { Combobox } from "@base-ui/react/combobox";
import { Check, ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { matchesName } from "@/lib/names";

/** A list that opens on click and narrows while typing. Only a name from the list can be chosen. */
export function NameCombobox({
  id,
  names,
  value,
  error,
  onValueChange,
}: {
  id: string;
  names: string[];
  value: string;
  error?: string;
  onValueChange: (value: string) => void;
}) {
  return (
    <Combobox.Root
      items={names}
      value={value || null}
      onValueChange={(name) => onValueChange(name ?? "")}
      filter={matchesName}
      // Enter takes the first suggestion.
      autoHighlight
    >
      <div className="relative">
        <Combobox.Input
          id={id}
          render={<Input />}
          placeholder="Zgjidh ose shkruaj emrin"
          className="pr-10"
          autoFocus
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <Combobox.Trigger
          aria-label="Shfaq arkatarët"
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-muted-foreground outline-none"
        >
          <ChevronDown className="size-4" aria-hidden />
        </Combobox.Trigger>
      </div>
      <Combobox.Portal>
        <Combobox.Positioner sideOffset={4} className="isolate z-50">
          <Combobox.Popup className="max-h-[min(var(--available-height),18rem)] w-(--anchor-width) overflow-y-auto overscroll-contain rounded-lg bg-popover p-1 text-popover-foreground shadow-lg ring-1 ring-foreground/10">
            <Combobox.Empty className="px-2 py-2 text-sm text-muted-foreground empty:hidden">
              Nuk u gjet. Regjistroje te Cilësimet.
            </Combobox.Empty>
            <Combobox.List>
              {(name: string) => (
                <Combobox.Item
                  key={name}
                  value={name}
                  className="relative flex cursor-default items-center rounded-md py-2 pr-8 pl-2 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground pointer-coarse:py-3"
                >
                  <span className="truncate">{name}</span>
                  <Combobox.ItemIndicator className="absolute right-2">
                    <Check className="size-4" aria-hidden />
                  </Combobox.ItemIndicator>
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
