"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

const config = {
  // Status colors carry meaning (red = untouched, green = done), so they are fixed per series.
  BELUM_DITINDAKLANJUTI: { label: "Belum Ditindaklanjuti", color: "oklch(0.64 0.2 25)" },
  DALAM_PROSES: { label: "Dalam Proses", color: "oklch(0.8 0.15 85)" },
  BELUM_SESUAI: { label: "Belum Sesuai", color: "oklch(0.7 0.17 50)" },
  SESUAI: { label: "Sesuai", color: "oklch(0.65 0.15 150)" },
  TIDAK_DAPAT_DITINDAKLANJUTI: { label: "Tidak Dapat Ditindaklanjuti", color: "oklch(0.6 0 0)" },
} satisfies ChartConfig;

export function UnitChart({ data }: { data: Record<string, string | number>[] }) {
  return (
    <ChartContainer config={config} className="h-72 w-full">
      <BarChart data={data} accessibilityLayer>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="unit" tickLine={false} axisLine={false} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} className="flex-wrap" />
        {Object.keys(config).map((k, i, all) => (
          <Bar key={k} dataKey={k} stackId="s" maxBarSize={72} fill={`var(--color-${k})`} radius={i === all.length - 1 ? [4, 4, 0, 0] : 0} />
        ))}
      </BarChart>
    </ChartContainer>
  );
}
