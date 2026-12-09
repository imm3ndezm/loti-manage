import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { FileSpreadsheet, FileText, FileX } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import Input from "@/components/ui/Input";
import QueryStatus from "@/components/ui/QueryStatus";
import Segmented from "@/components/ui/Segmented";
import Select from "@/components/ui/Select";
import Table from "@/components/ui/Table";
import { formatDate, formatMoney, formatMonth, formatNumber, today } from "@/lib/format";
import { saveFile } from "@/lib/download";
import { PAYMENT_METHODS } from "@/modules/collection/constants";
import { exportReport, getReport, getReportOptions, reportKeys } from "@/modules/reports/api";
import { PERIODS, REPORTS } from "@/modules/reports/constants";

const FORMATTERS = {
    money: formatMoney,
    number: formatNumber,
    month: formatMonth,
    date: formatDate,
};

const cell = (type, value) => {
    if (value === null || value === undefined || value === "") return "—";
    if (value === "Total") return value;

    return FORMATTERS[type]?.(value) ?? value;
};

/** Columnas del servidor a columnas de la tabla. La primera es el título de cada tarjeta en el celular. */
const toColumns = (columns) =>
    columns.map(({ key, label, type }, index) => ({
        key,
        header: label,
        primary: index === 0,
        align: ["money", "number"].includes(type) ? "right" : undefined,
        render: (row) => {
            if (row.isTotal) return row[key] === undefined ? "" : <strong>{cell(type, row[key])}</strong>;

            const text = cell(type, row[key]);

            return index === 0 ? <span className="whitespace-nowrap">{text}</span> : text;
        },
    }));

function Filters({ type, params, setParam, usesPeriod }) {
    const options = useQuery({ queryKey: reportKeys.options, queryFn: getReportOptions, staleTime: 300_000 });
    const period = params.period;

    return (
        <div className="space-y-3">
            {usesPeriod && (
                <Segmented
                    label="Periodo"
                    options={PERIODS}
                    value={period}
                    onChange={(value) => setParam("period", value === "month" ? "" : value)}
                />
            )}
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {usesPeriod && period === "range" && (
                    <>
                        <label className="flex items-center gap-2 text-base text-cool-steel-700 lg:text-sm">
                            <span className="w-12 shrink-0">Desde</span>
                            <Input
                                type="date"
                                max={params.to || today()}
                                value={params.from}
                                onChange={(event) => setParam("from", event.target.value)}
                            />
                        </label>
                        <label className="flex items-center gap-2 text-base text-cool-steel-700 lg:text-sm">
                            <span className="w-12 shrink-0">Hasta</span>
                            <Input
                                type="date"
                                min={params.from || undefined}
                                value={params.to}
                                onChange={(event) => setParam("to", event.target.value)}
                            />
                        </label>
                    </>
                )}
                <Select
                    aria-label="Filtrar por lotificación"
                    value={params.subdivision_id}
                    onChange={(value) => setParam("subdivision", value)}
                    options={[
                        { value: "", label: "Todas las lotificaciones" },
                        ...(options.data?.subdivisions ?? []).map(({ id, name }) => ({ value: String(id), label: name })),
                    ]}
                />
                {type === "collected" && (
                    <>
                        <Select
                            aria-label="Filtrar por forma de pago"
                            value={params.method}
                            onChange={(value) => setParam("method", value)}
                            options={[
                                { value: "", label: "Todas las formas" },
                                ...PAYMENT_METHODS.map(({ value, label }) => ({ value, label })),
                            ]}
                        />
                        <Select
                            aria-label="Filtrar por quien cobró"
                            value={params.collector_id}
                            onChange={(value) => setParam("collector", value)}
                            options={[
                                { value: "", label: "Todos los cobradores" },
                                ...(options.data?.collectors ?? []).map(({ id, name }) => ({ value: String(id), label: name })),
                            ]}
                        />
                    </>
                )}
            </div>
        </div>
    );
}

/** Los 4 reportes, con periodo y filtros en la dirección, y su descarga en Excel o PDF. */
export default function Reports() {
    const [search, setSearch] = useSearchParams();
    const type = REPORTS.some(({ value }) => value === search.get("type")) ? search.get("type") : "debt";
    const params = {
        period: search.get("period") ?? "month",
        from: search.get("from") ?? "",
        to: search.get("to") ?? "",
        subdivision_id: search.get("subdivision") ?? "",
        method: type === "collected" ? (search.get("method") ?? "") : "",
        collector_id: type === "collected" ? (search.get("collector") ?? "") : "",
    };
    // Entre fechas espera a tener las dos. La deuda es a hoy y no usa periodo.
    const isReady = type === "debt" || params.period !== "range" || (params.from !== "" && params.to !== "");

    const query = useQuery({
        queryKey: reportKeys.report(type, params),
        queryFn: () => getReport(type, params),
        enabled: isReady,
        placeholderData: keepPreviousData,
    });
    const download = useMutation({
        mutationFn: (format) => exportReport(type, params, format),
        meta: { toastValidation: true },
        onSuccess: (file) => saveFile(file),
    });

    const setParam = (name, value) =>
        setSearch(
            (current) => {
                const next = new URLSearchParams(current);
                if (value) next.set(name, value);
                else next.delete(name);
                if (name === "period" && value !== "range") {
                    next.delete("from");
                    next.delete("to");
                }

                return next;
            },
            { replace: true },
        );

    const report = query.data;
    const usesPeriod = report?.uses_period ?? type !== "debt";

    return (
        <div className="space-y-4">
            <Segmented
                label="Reporte"
                options={REPORTS}
                value={type}
                onChange={(value) =>
                    setSearch(
                        (current) => {
                            // Se conservan periodo, fechas y lotificación; los demás filtros son de cada reporte.
                            const next = new URLSearchParams();
                            for (const name of ["period", "from", "to", "subdivision"]) {
                                if (current.get(name)) next.set(name, current.get(name));
                            }
                            next.set("type", value);

                            return next;
                        },
                        { replace: true },
                    )
                }
            />

            <Card className="space-y-4">
                <Filters type={type} params={params} setParam={setParam} usesPeriod={usesPeriod} />
                {report && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cool-steel-200 pt-4">
                        <div>
                            <h2 className="text-lg font-semibold lg:text-base">{report.title}</h2>
                            <p className="text-sm text-cool-steel-600">{report.subtitle}</p>
                        </div>
                        <div className="flex gap-2">
                            <Button
                                variant="secondary"
                                icon={FileSpreadsheet}
                                loading={download.isPending && download.variables === "xlsx"}
                                disabled={download.isPending}
                                onClick={() => download.mutate("xlsx")}
                            >
                                Excel
                            </Button>
                            <Button
                                variant="secondary"
                                icon={FileText}
                                loading={download.isPending && download.variables === "pdf"}
                                disabled={download.isPending}
                                onClick={() => download.mutate("pdf")}
                            >
                                PDF
                            </Button>
                        </div>
                    </div>
                )}
            </Card>

            {!isReady && <p className="text-base text-cool-steel-700 lg:text-sm">Elija las dos fechas.</p>}
            {isReady && (!report || query.isError) && (
                <QueryStatus query={query} loadingLabel="Cargando el reporte" errorMessage="No se pudo cargar el reporte." />
            )}

            {report && !query.isError && (
                <>
                    <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        {report.summary.map(([label, value]) => (
                            <Card key={label}>
                                <dt className="text-sm text-cool-steel-600">{label}</dt>
                                <dd className="text-2xl font-semibold text-cool-steel-900 tabular-nums">{value}</dd>
                            </Card>
                        ))}
                    </dl>
                    {report.rows.length === 0 ? (
                        <EmptyState icon={FileX} message="No hay datos para este periodo y estos filtros." />
                    ) : (
                        <Table
                            caption={report.title}
                            columns={toColumns(report.columns)}
                            rows={[
                                ...report.rows.map((row, index) => ({ ...row, rowKey: index })),
                                { ...report.totals, isTotal: true, rowKey: "total" },
                            ]}
                            rowKey={(row) => row.rowKey}
                        />
                    )}
                </>
            )}
        </div>
    );
}
