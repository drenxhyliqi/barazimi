"use client";

// Adapted from "Number Flow Trading" by @uilayout.contact on 21st.dev:
// euro cents instead of dollars, and the badge shows an amount, not a percentage.
import NumberFlow, { useCanAnimate, type Format } from "@number-flow/react";
import { ArrowUp } from "lucide-react";
import { motion } from "motion/react";
import type { MaybeCents } from "@/types/reconciliation";

const MotionNumberFlow = motion.create(NumberFlow);
const MotionArrowUp = motion.create(ArrowUp);

/** Same result as formatEUR: €1,234.50 */
const EUR: Format = { style: "currency", currency: "EUR" };
const SIGNED_EUR: Format = { ...EUR, signDisplay: "exceptZero" };

/** An amount whose digits roll when it changes; unknown amounts show as a dash. */
export function Amount({ cents, className }: { cents: MaybeCents; className?: string }) {
  if (cents === null) return <span className={className}>–</span>;
  return <NumberFlow value={cents / 100} locales="en-US" format={EUR} className={className} />;
}

export function PriceWithDiff({ value, diff }: { value: MaybeCents; diff: MaybeCents }) {
  const canAnimate = useCanAnimate();

  return (
    <span className="flex flex-col items-start gap-2 tabular-nums">
      <Amount cents={value} className="text-4xl font-semibold tracking-tight" />
      {diff !== null && (
        <motion.span
          className="inline-flex items-center bg-primary px-[0.6em] text-xl text-primary-foreground"
          style={{ borderRadius: 999 }}
          layout={canAnimate}
          transition={{ layout: { duration: 0.9, bounce: 0, type: "spring" } }}
        >
          {diff !== 0 && (
            <MotionArrowUp
              aria-hidden
              className="mr-0.5 size-[0.75em]"
              absoluteStrokeWidth
              strokeWidth={3}
              transition={{ rotate: { type: "spring", duration: 0.5, bounce: 0 } }}
              animate={{ rotate: diff > 0 ? 0 : -180 }}
              initial={false}
            />
          )}
          <MotionNumberFlow
            value={diff / 100}
            locales="en-US"
            className="font-semibold"
            format={SIGNED_EUR}
            layout={canAnimate}
            layoutRoot={canAnimate}
          />
        </motion.span>
      )}
    </span>
  );
}
