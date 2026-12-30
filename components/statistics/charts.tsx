"use client";

import type { ReactElement } from "react";
import { Bar, BarChart, CartesianGrid, Pie, PieChart, ReferenceLine, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { formatEUR, formatSignedEUR } from "@/lib/formatting";
import { niceTicks, type Bucket, type Group, type Share } from "@/lib/statistics";

/** Fixed size, for paper: a printed page cannot be measured in advance. */
export interface PrintSize {
  width: number;
  height: number;
}

export const shareColor = (slot: number | null) => `var(--chart-${slot ?? 5})`;
export const percent = (part: number, whole: number) =>
  `${whole ? Number(((part / whole) * 100).toFixed(1)) : 0}%`;

const AXIS = { fontSize: 11, fill: "var(--muted-foreground)" };

function axisEUR(cents: number): string {
  const euros = Math.abs(cents) / 100;
  const text = euros >= 10_000 ? `${Number((euros / 1000).toFixed(1))}K` : euros.toLocaleString("en-US");
  return `${cents < 0 ? "-" : ""}€${text}`;
}

function Frame({ size, className, children }: { size?: PrintSize; className: string; children: ReactElement }) {
  if (size) return <div style={size}>{children}</div>;
  return <ChartContainer config={{}} className={className}>{children}</ChartContainer>;
}

function BucketTooltip({ active, payload }: { active?: boolean; payload?: readonly { payload?: Bucket }[] }) {
  const bucket = payload?.[0]?.payload;
  if (!active || !bucket) return null;
  const rows = [
    ["ARKA", formatEUR(bucket.arkaCents)],
    ["SISTEMI", formatEUR(bucket.sistemiCents)],
    ["DIFERENCA", formatSignedEUR(bucket.differenceCents)],
    ["Barazime", bucket.count],
  ];
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-xl">
      <p className="mb-1.5 font-medium">{bucket.title}</p>
      <dl className="space-y-1 tabular-nums">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-6">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Columns over time: ARKA with one highlighted, or DIFERENCA above and below zero. */
export function BucketChart({
  data,
  value,
  highlight,
  onOpen,
  size,
}: {
  data: Bucket[];
  value: "arkaCents" | "differenceCents";
  /** Date of the column to highlight. */
  highlight?: string;
  onOpen?: (bucket: Bucket) => void;
  size?: PrintSize;
}) {
  const color = (bucket: Bucket) => {
    if (value === "arkaCents") return bucket.date === highlight ? "var(--chart-1)" : "var(--chart-5)";
    return bucket.differenceCents < 0 ? "var(--chart-1)" : "var(--chart-2)";
  };
  const ticks = niceTicks(data.map((bucket) => bucket[value]));
  return (
    <Frame size={size} className="aspect-auto h-56 w-full sm:h-64">
      <BarChart
        {...size}
        data={data.map((bucket) => ({ ...bucket, fill: color(bucket) }))}
        margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
        accessibilityLayer
      >
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={6} tick={AXIS} interval={size && data.length > 20 ? 1 : "preserveStartEnd"} />
        <YAxis tickFormatter={axisEUR} tickLine={false} axisLine={false} width={52} tick={AXIS} ticks={ticks} domain={[ticks[0], ticks[ticks.length - 1]]} interval={0} />
        <ReferenceLine y={0} stroke="var(--muted-foreground)" />
        {!size && <ChartTooltip cursor={{ fill: "var(--muted)" }} content={<BucketTooltip />} />}
        <Bar
          dataKey={value}
          radius={[4, 4, 0, 0]}
          maxBarSize={24}
          isAnimationActive={!size}
          className={onOpen && "cursor-pointer"}
          onClick={(_, index) => onOpen?.(data[index])}
        />
      </BarChart>
    </Frame>
  );
}

function ShareTooltip({ active, payload, total }: { active?: boolean; payload?: readonly { payload?: Share }[]; total: number }) {
  const share = payload?.[0]?.payload;
  if (!active || !share) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-xl tabular-nums">
      <p className="font-medium">{share.name}</p>
      <p className="mt-0.5 text-muted-foreground">{formatEUR(share.cents)} · {percent(share.cents, total)}</p>
    </div>
  );
}

/** What ARKA is made of, with the amounts beside the circle. */
export function SharesChart({ shares, size }: { shares: Share[]; size?: PrintSize }) {
  const total = shares.reduce((sum, share) => sum + share.cents, 0);
  // A circle cannot show an amount below zero, so then only the list is shown.
  const drawable = total > 0 && shares.every((share) => share.cents > 0);
  return (
    <div className={size ? "flex items-center gap-6" : "flex flex-col items-center gap-5"}>
      {drawable && (
        <div className="relative shrink-0">
          <Frame size={size} className="aspect-square h-48">
            <PieChart {...size} accessibilityLayer>
              {!size && <ChartTooltip content={<ShareTooltip total={total} />} />}
              <Pie
                data={shares.map((share) => ({ ...share, fill: shareColor(share.slot) }))}
                dataKey="cents"
                nameKey="name"
                innerRadius="70%"
                outerRadius="100%"
                startAngle={90}
                endAngle={-270}
                stroke="var(--card)"
                strokeWidth={shares.length > 1 ? 2 : 0}
                isAnimationActive={!size}
              />
            </PieChart>
          </Frame>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xs text-muted-foreground">ARKA</span>
            {!size && <span className="text-lg font-semibold tracking-tight">{formatEUR(total)}</span>}
          </div>
        </div>
      )}
      <ul className="w-full space-y-2 text-sm">
        {shares.map((share) => (
          <li key={share.name} className="flex items-center gap-2.5">
            <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: shareColor(share.slot) }} aria-hidden />
            <span className="min-w-0 flex-1 truncate">{share.name}</span>
            <span className="font-medium tabular-nums">{formatEUR(share.cents)}</span>
            {drawable && (
              <span className="w-12 text-right text-xs text-muted-foreground tabular-nums">{percent(share.cents, total)}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A ring filled by how many of the total. */
export function Ring({ part, whole, className }: { part: number; whole: number; className: string }) {
  const share = whole ? part / whole : 0;
  return (
    <div className={`relative ${className}`} role="img" aria-label={`${part} nga ${whole}, ${percent(part, whole)}`}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r="43" fill="none" strokeWidth="12" stroke="var(--chart-4)" opacity="0.2" />
        {share > 0 && (
          <circle
            cx="50" cy="50" r="43" fill="none" strokeWidth="12" stroke="var(--chart-4)"
            strokeLinecap={share < 1 ? "round" : "butt"}
            pathLength="100"
            strokeDasharray={`${share * 100} 100`}
          />
        )}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[1.5em] font-semibold tracking-tight">
        {percent(part, whole)}
      </span>
    </div>
  );
}

/** Highest first, all on one scale. */
export function RankedBars({ groups }: { groups: Group[] }) {
  const max = Math.max(...groups.map((g) => g.arkaCents), 1);
  return (
    <ul className="space-y-4 print:space-y-2">
      {groups.map((group) => (
        <li key={group.name}>
          <div className="flex items-baseline justify-between gap-3 text-sm print:text-xs">
            <span className="min-w-0 truncate font-medium">{group.name}</span>
            <span className="font-medium tabular-nums">{formatEUR(group.arkaCents)}</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-chart-5/20 print:mt-1 print:h-1.5">
            <div className="h-full rounded-full bg-chart-1" style={{ width: `${(Math.max(group.arkaCents, 0) / max) * 100}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground tabular-nums print:mt-0.5 print:text-[0.65rem]">
            {group.count} {group.count === 1 ? "barazim" : "barazime"} · Diferenca {formatSignedEUR(group.differenceCents)}
          </p>
        </li>
      ))}
    </ul>
  );
}
