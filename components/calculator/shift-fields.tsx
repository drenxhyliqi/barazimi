import { Clock } from "lucide-react";
import { FieldError, TextInput } from "@/components/calculator/field";
import { NameCombobox } from "@/components/calculator/name-combobox";
import { Panel } from "@/components/layout/panel";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { normalizeTime, type FormErrors } from "@/lib/validations";
import type { ReconciliationForm } from "@/types/reconciliation";

type ShiftField = "employee" | "register" | "date" | "shiftStart" | "shiftEnd";

export function ShiftFields({
  form,
  employees,
  registers,
  errors,
  onChange,
}: {
  form: ReconciliationForm;
  /** Registered cashiers; while there are none, the name is typed. */
  employees: string[];
  registers: string[];
  errors: FormErrors;
  onChange: (patch: Partial<Pick<ReconciliationForm, ShiftField>>) => void;
}) {
  const field = (name: ShiftField, label: string, type: "text" | "date" | "time", className: string) => (
    <div className={className}>
      <Label htmlFor={name} className="mb-1.5">{label}</Label>
      <TextInput
        id={name}
        type={type === "date" ? "date" : "text"}
        {...(type === "time" && {
          // Plain text: browsers show AM/PM for time inputs on some devices.
          inputMode: "numeric",
          placeholder: "00:00",
          maxLength: 5,
          onBlur: () => onChange({ [name]: normalizeTime(form[name]) ?? form[name] }),
        })}
        value={form[name]}
        error={errors[name]}
        autoFocus={name === "employee"}
        onValueChange={(value) => onChange({ [name]: value })}
      />
      <FieldError id={name} message={errors[name]} />
    </div>
  );

  // A saved record may use a name that has since been removed from Settings.
  const withCurrent = (names: string[], current: string) =>
    current && !names.includes(current) ? [current, ...names] : names;

  return (
    <Panel title="Ndërrimi" icon={Clock}>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-6">
        {employees.length === 0 ? (
          field("employee", "Emri i arkatarit", "text", "col-span-2 sm:col-span-4")
        ) : (
          <div className="col-span-2 sm:col-span-4">
            <Label htmlFor="employee" className="mb-1.5">Emri i arkatarit</Label>
            <NameCombobox
              id="employee"
              names={withCurrent(employees, form.employee)}
              value={form.employee}
              error={errors.employee}
              onValueChange={(employee) => onChange({ employee })}
            />
            <FieldError id="employee" message={errors.employee} />
          </div>
        )}
        <div className="max-[379px]:col-span-2 sm:col-span-2">
          <Label htmlFor="register" className="mb-1.5">Arka</Label>
          <Select
            value={form.register || null}
            onValueChange={(value) => onChange({ register: value ?? "" })}
          >
            <SelectTrigger
              id="register"
              className="w-full"
              aria-invalid={errors.register ? true : undefined}
              aria-describedby={errors.register ? "register-error" : undefined}
            >
              <SelectValue placeholder="Zgjidh" />
            </SelectTrigger>
            <SelectContent>
              {withCurrent(registers, form.register).map((name) => (
                <SelectItem key={name} value={name}>{name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError id="register" message={errors.register} />
        </div>
        {field("date", "Data", "date", "max-[379px]:col-span-2 sm:col-span-2")}
        {field("shiftStart", "Ora e fillimit", "time", "sm:col-span-2")}
        {field("shiftEnd", "Ora e mbarimit", "time", "sm:col-span-2")}
      </div>
    </Panel>
  );
}
