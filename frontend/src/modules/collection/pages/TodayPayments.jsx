import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Banknote } from "lucide-react";
import { useState } from "react";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import Pagination from "@/components/ui/Pagination";
import QueryStatus from "@/components/ui/QueryStatus";
import Table from "@/components/ui/Table";
import TextLink from "@/components/ui/TextLink";
import { ROLES } from "@/constants/roles";
import useAuth from "@/hooks/useAuth";
import { formatDateTime, formatMoney, formatMonth } from "@/lib/format";
import { collectionKeys, getTodayPayments } from "@/modules/collection/api";
import ReceiptModal from "@/modules/collection/components/ReceiptModal";
import { methodLabel } from "@/modules/collection/constants";
import CorrectionDialog from "@/modules/payments/components/CorrectionDialog";
import PaymentRowActions from "@/modules/payments/components/PaymentRowActions";
import { PAYMENT_STATUSES } from "@/modules/payments/constants";

const COLUMNS = [
    {
        key: "lot",
        header: "Lote",
        primary: true,
        render: ({ lot }) => (
            <TextLink to={`/collect/${lot.id}`} className="whitespace-nowrap tabular-nums">
                {lot.code}
            </TextLink>
        ),
    },
    { key: "customer", header: "Cliente" },
    { key: "periods", header: "Meses", render: ({ periods }) => periods.map(formatMonth).join(", ") },
    {
        key: "method",
        header: "Forma de pago",
        render: ({ method, status, receipt_number, reference_number }) =>
            `${methodLabel(method)} ${receipt_number ?? reference_number}${status === "confirmed" ? "" : `, ${PAYMENT_STATUSES[status].label.toLowerCase()}`}`,
    },
    { key: "created_at", header: "Hora", render: ({ created_at }) => formatDateTime(created_at).slice(-5) },
    { key: "amount", header: "Monto", align: "right", render: ({ amount }) => <strong>{formatMoney(amount)}</strong> },
];

const RECEIVER = { key: "received_by", header: "Recibió" };

/** Cobros de hoy: el cobrador ve los suyos; la oficina, los de todos. */
export default function TodayPayments() {
    const { user } = useAuth();
    const [page, setPage] = useState(1);
    const [receipt, setReceipt] = useState(null);
    const [correcting, setCorrecting] = useState(null);
    const query = useQuery({
        queryKey: collectionKeys.today(page),
        queryFn: () => getTodayPayments(page),
        placeholderData: keepPreviousData,
    });

    if (!query.data) {
        return <QueryStatus query={query} loadingLabel="Cargando cobros" errorMessage="No se pudieron cargar los cobros." />;
    }

    const { data: payments, meta } = query.data;

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 lg:max-w-xl">
                {[
                    ["Efectivo", meta.totals.cash],
                    ["Transferencias", meta.totals.transfer],
                ].map(([label, total]) => (
                    <Card key={label}>
                        <p className="text-base text-cool-steel-700 lg:text-sm">{label}</p>
                        <p className="text-2xl font-semibold tabular-nums">{formatMoney(total)}</p>
                    </Card>
                ))}
            </div>
            {payments.length === 0 ? (
                <EmptyState icon={Banknote} message="Todavía no hay cobros hoy." />
            ) : (
                <>
                    <Table
                        caption="Cobros de hoy"
                        columns={user.role === ROLES.COLLECTOR ? COLUMNS : [...COLUMNS, RECEIVER]}
                        rows={payments}
                        actions={(payment) => (
                            <PaymentRowActions payment={payment} onReceipt={setReceipt} onCorrect={setCorrecting} />
                        )}
                    />
                    <Pagination meta={meta} onPageChange={setPage} />
                </>
            )}
            <ReceiptModal payment={receipt} onClose={() => setReceipt(null)} />
            <CorrectionDialog payment={correcting} onClose={() => setCorrecting(null)} />
        </div>
    );
}
