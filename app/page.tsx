import { Calculator } from "@/components/calculator/calculator";
import { ClientOnly } from "@/components/layout/client-only";

export default function CalculatorPage() {
  return (
    <ClientOnly>
      <Calculator />
    </ClientOnly>
  );
}
