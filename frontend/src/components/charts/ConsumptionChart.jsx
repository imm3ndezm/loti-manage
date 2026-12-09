import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ChartCard from "@/components/charts/ChartCard";
import ChartTooltip from "@/components/charts/ChartTooltip";
import { axisProps, CHART_COLORS, shortMonth } from "@/components/charts/chartTheme";
import { formatMonth, formatNumber } from "@/lib/format";

const SERIES = [
    { key: "m3", label: "Consumo (m³)", color: CHART_COLORS.consumption, format: (value) => `${formatNumber(value)} m³` },
];

const COLUMNS = [
    { key: "month", header: "Mes", primary: true, render: ({ month }) => formatMonth(month) },
    { key: "m3", header: "Consumo (m³)", align: "right", render: ({ m3 }) => formatNumber(m3) },
];

/** Línea suave del consumo de agua por mes, con el área en degradado. */
export default function ConsumptionChart({ months }) {
    const { color } = SERIES[0];

    return (
        <ChartCard title="Consumo de agua por mes" legend={SERIES} columns={COLUMNS} rows={months}>
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={months} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                        <linearGradient id="area-m3" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={color} stopOpacity={0.45} />
                            <stop offset="100%" stopColor={color} stopOpacity={0.02} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke={CHART_COLORS.grid} strokeDasharray="4 4" />
                    <XAxis dataKey="month" tickFormatter={shortMonth} {...axisProps} />
                    <YAxis width={48} tickFormatter={formatNumber} {...axisProps} />
                    <Tooltip cursor={{ stroke: color, strokeDasharray: "4 4" }} content={<ChartTooltip series={SERIES} />} />
                    <Area
                        type="monotone"
                        dataKey="m3"
                        stroke={color}
                        strokeWidth={2.5}
                        fill="url(#area-m3)"
                        dot={{ r: 3, fill: "#fff", stroke: color, strokeWidth: 2 }}
                        activeDot={{ r: 5, fill: color, stroke: "#fff", strokeWidth: 2 }}
                        animationDuration={800}
                    />
                </AreaChart>
            </ResponsiveContainer>
        </ChartCard>
    );
}
