import { formatMonth } from "@/lib/format";

/**
 * Tooltip de las gráficas: el mes y cada serie con su color y su valor ya formateado.
 * series: [{ key, label, color, format }]
 */
export default function ChartTooltip({ active, payload, label, series }) {
    if (!active || !payload?.length) return null;

    return (
        <div className="min-w-44 rounded-md border border-cool-steel-200 bg-white/95 px-3 py-2 text-sm shadow-md backdrop-blur-sm">
            <p className="mb-1 font-semibold text-cool-steel-900">{formatMonth(label)}</p>
            <dl className="space-y-1">
                {series.map(({ key, label: name, color, format }) => {
                    const item = payload.find((entry) => entry.dataKey === key);

                    return (
                        item && (
                            <div key={key} className="flex items-center justify-between gap-4">
                                <dt className="flex items-center gap-2 text-cool-steel-700">
                                    <span className="size-2.5 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
                                    {name}
                                </dt>
                                <dd className="font-medium text-cool-steel-900 tabular-nums">{format(item.value)}</dd>
                            </div>
                        )
                    );
                })}
            </dl>
        </div>
    );
}
