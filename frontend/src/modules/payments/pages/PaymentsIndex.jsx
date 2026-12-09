import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Receipt } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import EmptyState from "@/components/ui/EmptyState";
import Input from "@/components/ui/Input";
import Pagination from "@/components/ui/Pagination";
import QueryStatus from "@/components/ui/QueryStatus";
import Select from "@/components/ui/Select";
import Table from "@/components/ui/Table";
import TextLink from "@/components/ui/TextLink";
import useDebounce from "@/hooks/useDebounce";
import { formatDate, formatMoney, formatMonth } from "@/lib/format";
import ReceiptModal from "@/modules/collection/components/ReceiptModal";
import { methodLabel, PAYMENT_METHODS } from "@/modules/collection/constants";
import { getPayments, paymentKeys } from "@/modules/payments/api";
import { PaymentStatusBadge } from "@/modules/payments/components/Badges";
import CorrectionDialog from "@/modules/payments/components/CorrectionDialog";
import PaymentRowActions from "@/modules/payments/components/PaymentRowActions";
import { PAYMENT_STATUSES, statusOptions } from "@/modules/payments/constants";
import { getSubdivisions, subdivisionKeys } from "@/modules/subdivisions/api";

const METHOD_FILTERS = [{ value: "", label: "Todas las formas" }, ...PAYMENT_METHODS.map(({ value, label }) => ({ value, label }))];

export const PAYMENT_COLUMNS = [
    {
        key: "lot",
        header: "Lote",
        primary: true,
        render: ({ lot }) => (
            <TextLink to={`/lots/${lot.id}`} className="whitespace-nowrap tabular-nums">
                {lot.code}
            </TextLink>
        ),
    },
    { key: "paid_at", header: "Fecha", render: ({ paid_at }) => formatDate(paid_at) },
    { key: "customer", header: "Cliente" },
    { key: "periods", header: "Meses", render: ({ periods }) => periods.map(formatMonth).join(", ") },
    {
        key: "method",
        header: "Forma de pago",
        render: ({ method, receipt_number, reference_number }) => `${methodLabel(method)} ${receipt_number ?? reference_number}`,
    },
    { key: "status", header: "Estado", render: ({ status }) => <PaymentStatusBadge status={status} /> },
    { key: "received_by", header: "Recibió" },
    { key: "amount", header: "Monto", align: "right", render: ({ amount }) => <strong>{formatMoney(amount)}</strong> },
];

/** Historial de todos los pagos, con filtros. Los filtros van en la dirección. */
export default function PaymentsIndex() {
    const [params, setParams] = useSearchParams();
    const [search, setSearch] = useState(params.get("search") ?? "");
    const [receipt, setReceipt] = useState(null);
    const [correcting, setCorrecting] = useState(null);

    const filters = {
        search: useDebounce(search.trim()),
        subdivision_id: params.get("subdivision") ?? "",
        method: params.get("method") ?? "",
        status: params.get("status") ?? "",
        from: params.get("from") ?? "",
        to: params.get("to") ?? "",
        page: Number(params.get("page")) || 1,
    };

    const query = useQuery({
        queryKey: paymentKeys.list(filters),
        queryFn: () => getPayments(filters),
        placeholderData: keepPreviousData,
    });
    const subdivisions = useQuery({ queryKey: subdivisionKeys.list, queryFn: getSubdivisions });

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

    const payments = query.data?.data;
    const isFiltered = Object.entries(filters).some(([name, value]) => name !== "page" && value);

    return (
        <div className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                <Input
                    type="search"
                    aria-label="Buscar por lote o cliente"
                    placeholder="Buscar por lote o cliente"
                    value={search}
                    onChange={(event) => {
                        setSearch(event.target.value);
                        setParam("search", event.target.value.trim());
                    }}
                />
                <Select
                    aria-label="Filtrar por lotificación"
                    value={filters.subdivision_id}
                    onChange={(value) => setParam("subdivision", value)}
                    options={[
                        { value: "", label: "Todas las lotificaciones" },
                        ...(subdivisions.data ?? []).map(({ id, name }) => ({ value: String(id), label: name })),
                    ]}
                />
                <Select
                    aria-label="Filtrar por forma de pago"
                    value={filters.method}
                    onChange={(value) => setParam("method", value)}
                    options={METHOD_FILTERS}
                />
                <Select
                    aria-label="Filtrar por estado"
                    value={filters.status}
                    onChange={(value) => setParam("status", value)}
                    options={statusOptions(PAYMENT_STATUSES, "Todos los estados")}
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

            <QueryStatus query={query} loadingLabel="Cargando pagos" errorMessage="No se pudieron cargar los pagos." />

            {payments?.length === 0 && (
                <EmptyState
                    icon={Receipt}
                    message={isFiltered ? "Ningún pago coincide con los filtros." : "Todavía no hay pagos."}
                />
            )}

            {payments?.length > 0 && (
                <>
                    <Table
                        caption="Pagos"
                        columns={PAYMENT_COLUMNS}
                        rows={payments}
                        actions={(payment) => (
                            <PaymentRowActions payment={payment} onReceipt={setReceipt} onCorrect={setCorrecting} />
                        )}
                    />
                    <Pagination meta={query.data.meta} onPageChange={(page) => setParam("page", String(page))} />
                </>
            )}

            <ReceiptModal payment={receipt} onClose={() => setReceipt(null)} />
            <CorrectionDialog payment={correcting} onClose={() => setCorrecting(null)} />
        </div>
    );
}
