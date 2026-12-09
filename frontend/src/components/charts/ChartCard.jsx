import { useState } from "react";
import Card from "@/components/ui/Card";
import Segmented from "@/components/ui/Segmented";
import Table from "@/components/ui/Table";

const VIEWS = [
    { value: "chart", label: "Gráfica" },
    { value: "table", label: "Tabla" },
];

/**
 * Una gráfica con su tabla de datos en otra pestaña, para leer los números exactos.
 * legend: [{ label, color }]
 */
export default function ChartCard({ title, description, legend, columns, rows, children }) {
    const [view, setView] = useState("chart");

    return (
        <Card as="section" className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="text-lg font-semibold lg:text-base">{title}</h2>
                    {description && <p className="mt-1 text-sm text-cool-steel-600">{description}</p>}
                </div>
                <Segmented label={`Ver ${title.toLowerCase()} como`} options={VIEWS} value={view} onChange={setView} />
            </div>
            {view === "chart" ? (
                <>
                    <ul className="flex flex-wrap gap-4 text-sm text-cool-steel-700" aria-label="Leyenda">
                        {legend.map(({ label, color }) => (
                            <li key={label} className="flex items-center gap-2">
                                <span className="size-3 rounded-sm" style={{ backgroundColor: color }} aria-hidden="true" />
                                {label}
                            </li>
                        ))}
                    </ul>
                    <div className="h-72" role="img" aria-label={`${title}. La tabla tiene los números exactos.`}>
                        {children}
                    </div>
                </>
            ) : (
                <Table caption={title} columns={columns} rows={rows} rowKey={(row) => row.month} />
            )}
        </Card>
    );
}
