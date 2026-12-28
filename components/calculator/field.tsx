import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { centsToInput } from "@/lib/formatting";
import { cn } from "@/lib/utils";
import { parseMoney } from "@/lib/validations";

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={`${id}-error`} className="mt-1 text-xs text-destructive">
      {message}
    </p>
  );
}

export type TextInputProps = Omit<ComponentProps<"input">, "onChange" | "value" | "id"> & {
  id: string;
  value: string;
  onValueChange: (value: string) => void;
  error?: string;
};

export function TextInput({ id, onValueChange, error, ...props }: TextInputProps) {
  return (
    <Input
      id={id}
      autoComplete="off"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-error` : undefined}
      onChange={(e) => onValueChange(e.target.value)}
      {...props}
    />
  );
}

/** Enter and the arrow keys move between inputs marked data-count. */
export function NumberInput({ className, ...props }: TextInputProps) {
  return (
    <TextInput
      data-count=""
      inputMode="numeric"
      placeholder="0"
      onFocus={(e) => e.target.select()}
      className={cn("text-right tabular-nums", className)}
      {...props}
    />
  );
}

export function MoneyInput({ className, onValueChange, value, ...props }: TextInputProps) {
  return (
    <div className="relative">
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-sm text-muted-foreground"
      >
        €
      </span>
      <NumberInput
        inputMode="decimal"
        placeholder="0.00"
        value={value}
        onValueChange={onValueChange}
        onBlur={() => {
          const cents = parseMoney(value);
          if (value.trim() && cents !== null) onValueChange(centsToInput(cents));
        }}
        className={cn("pl-6", className)}
        {...props}
      />
    </div>
  );
}

export function MoneyField({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <div>
      <Label htmlFor={props.id} className="mb-1.5">{label}</Label>
      <MoneyInput {...props} />
      <FieldError id={props.id} message={props.error} />
    </div>
  );
}
