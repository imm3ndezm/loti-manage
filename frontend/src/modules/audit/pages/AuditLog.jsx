import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ScrollText } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import EmptyState from "@/components/ui/EmptyState";
import Input from "@/components/ui/Input";
import Pagination from "@/components/ui/Pagination";
import QueryStatus from "@/components/ui/QueryStatus";
import Select from "@/components/ui/Select";
import Table from "@/components/ui/Table";
import { formatDateTime } from "@/lib/format";
import { getAuditLogs, reportKeys } from "@/modules/reports/api";
import { getUsers, userKeys } from "@/modules/users/api";

export const AUDIT_TYPES = {
    charge: "Cobro",
    customer: "Cliente",
    lot: "Lote",
    lot_alert: "Alerta",
    meter: "Medidor",
    payment: "Pago",
    payment_correction: "Corrección de pago",
    reading: "Lectura",
    service_event: "Corte o reconexión",
    setting: "Configuración",
    subdivision: "Lotificación",
    subdivision_rate: "Tarifa",
    user: "Usuario",
};

export const AUDIT_ACTIONS = {
    created: "Creó",
    updated: "Cambió",
    deleted: "Borró",
    lots_created: "Creó lotes",
    lots_deleted: "Borró lotes",
    subdivisions_assigned: "Asignó lotificaciones",
};

const show = (value) => {
    if (value === null || value === undefined || value === "") return "vacío";
    if (typeof value === "object") return JSON.stringify(value);

    return String(value);
};

/** Cada campo que cambió, con su valor anterior y el nuevo. */
function Changes({ log }) {
    const fields = [...new Set([...Object.keys(log.old_values), ...Object.keys(log.new_values)])];

    if (fields.length === 0) return "—";

    return (
        <details className="max-w-md">
            <summary className="cursor-pointer text-pale-sky-700">
                {fields.length === 1 ? "1 campo" : `${fields.length} campos`}
            </summary>
            <dl className="mt-2 space-y-1 text-xs">
                {fields.map((field) => (
                    <div key={field} className="break-words">
                        <dt className="inline font-medium">{field}: </dt>
                        <dd className="inline">
                            {log.action === "updated"
                                ? `${show(log.old_values[field])} → ${show(log.new_values[field])}`
                                : show(log.new_values[field] ?? log.old_values[field])}
                        </dd>
                    </div>
                ))}
            </dl>
        </details>
    );
}

const COLUMNS = [
    { key: "created_at", header: "Fecha", primary: true, render: ({ created_at }) => formatDateTime(created_at) },
    { key: "user", header: "Usuario", render: ({ user }) => user ?? "Sistema" },
    { key: "action", header: "Acción", render: ({ action }) => AUDIT_ACTIONS[action] ?? action },
    { key: "type", header: "Registro", render: ({ type, auditable_id }) => `${AUDIT_TYPES[type] ?? type} #${auditable_id}` },
    { key: "changes", header: "Cambios", render: (log) => <Changes log={log} /> },
    { key: "ip_address", header: "IP", render: ({ ip_address }) => ip_address ?? "—" },
];

const toOptions = (labels, all) => [{ value: "", label: all }, ...Object.entries(labels).map(([value, label]) => ({ value, label }))];

/** Quién, cuándo y qué cambió. Solo se lee: nadie puede editar ni borrar estos registros. */
export default function AuditLog() {
    const [params, setParams] = useSearchParams();
    const filters = {
        user_id: params.get("user") ?? "",
        type: params.get("type") ?? "",
        action: params.get("action") ?? "",
        from: params.get("from") ?? "",
        to: params.get("to") ?? "",
        page: Number(params.get("page")) || 1,
    };
    const users = useQuery({ queryKey: userKeys.list({}), queryFn: () => getUsers({}) });
    const query = useQuery({
        queryKey: reportKeys.audit(filters),
        queryFn: () => getAuditLogs(filters),
        placeholderData: keepPreviousData,
    });

    const setParam = (name, value) =>
        setParams(
            (current) => {
                const next = new URLSearchParams(current);
                if (name !== "page") next.delete("page");
                if (value) next.set(name, value);
                else next.delete(name);

                return next;
            },
            { replace: true },
        );

    const logs = query.data?.data;

    return (
        <div className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                <Select
                    aria-label="Filtrar por usuario"
                    value={filters.user_id}
                    onChange={(value) => setParam("user", value)}
                    options={[
                        { value: "", label: "Todos los usuarios" },
                        ...(users.data?.data ?? []).map(({ id, name }) => ({ value: String(id), label: name })),
                    ]}
                />
                <Select
                    aria-label="Filtrar por registro"
                    value={filters.type}
                    onChange={(value) => setParam("type", value)}
                    options={toOptions(AUDIT_TYPES, "Todos los registros")}
                />
                <Select
                    aria-label="Filtrar por acción"
                    value={filters.action}
                    onChange={(value) => setParam("action", value)}
                    options={toOptions(AUDIT_ACTIONS, "Todas las acciones")}
                />
                <label className="flex items-center gap-2 text-base text-cool-steel-700 lg:text-sm">
                    <span className="w-12 shrink-0">Desde</span>
                    <Input type="date" value={filters.from} onChange={(event) => setParam("from", event.target.value)} />
                </label>
                <label className="flex items-center gap-2 text-base text-cool-steel-700 lg:text-sm">
                    <span className="w-12 shrink-0">Hasta</span>
                    <Input
                        type="date"
                        min={filters.from || undefined}
                        value={filters.to}
                        onChange={(event) => setParam("to", event.target.value)}
                    />
                </label>
            </div>

            <QueryStatus query={query} loadingLabel="Cargando la auditoría" errorMessage="No se pudo cargar la auditoría." />
            {logs?.length === 0 && <EmptyState icon={ScrollText} message="No hay registros con estos filtros." />}
            {logs?.length > 0 && (
                <>
                    <Table caption="Auditoría" columns={COLUMNS} rows={logs} />
                    <Pagination meta={query.data.meta} onPageChange={(page) => setParam("page", String(page))} />
                </>
            )}
        </div>
    );
}
