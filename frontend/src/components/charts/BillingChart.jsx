import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ChartCard from "@/components/charts/ChartCard";
import ChartTooltip from "@/components/charts/ChartTooltip";
import { axisProps, CHART_COLORS, shortMonth } from "@/components/charts/chartTheme";
import { formatMoney, formatMonth } from "@/lib/format";

const SERIES = [
    { key: "billed", label: "Facturado", color: CHART_COLORS.billed, format: formatMoney },
    { key: "collected", label: "Cobrado", color: CHART_COLORS.collected, format: formatMoney },
];

const COLUMNS = [
    { key: "month", header: "Mes", primary: true, render: ({ month }) => formatMonth(month) },
    ...SERIES.map(({ key, label }) => ({ key, header: label, align: "right", render: (row) => formatMoney(row[key]) })),
];

const compactMoney = (value) =>
    value >= 1000 ? `$${(value / 1000).toLocaleString("en-US", { maximumFractionDigits: 1 })}k` : `$${value}`;

/** Barras de facturado contra cobrado por mes, con degradado y esquinas redondeadas. */
export default function BillingChart({ months }) {
    const data = months.map((row) => ({ ...row, billed: Number(row.billed), collected: Number(row.collected) }));

    return (
        <ChartCard
            title="Facturado contra cobrado"
            description="Cobrado: pagos confirmados con fecha en ese mes."
            legend={SERIES}
            columns={COLUMNS}
            rows={months}
        >
            <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} barGap={4} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                        {SERIES.map(({ key, color }) => (
                            <linearGradient key={key} id={`bar-${key}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={color} stopOpacity={1} />
                                <stop offset="100%" stopColor={color} stopOpacity={0.55} />
                            </linearGradient>
                        ))}
                    </defs>
                    <CartesianGrid vertical={false} stroke={CHART_COLORS.grid} strokeDasharray="4 4" />
                    <XAxis dataKey="month" tickFormatter={shortMonth} {...axisProps} />
                    <YAxis width={56} tickFormatter={compactMoney} {...axisProps} />
                    <Tooltip cursor={{ fill: "#eef3f6" }} content={<ChartTooltip series={SERIES} />} />
                    {SERIES.map(({ key }) => (
                        <Bar
                            key={key}
                            dataKey={key}
                            fill={`url(#bar-${key})`}
                            radius={[6, 6, 0, 0]}
                            maxBarSize={36}
                            animationDuration={700}
                        />
                    ))}
                </BarChart>
            </ResponsiveContainer>
        </ChartCard>
    );
}
