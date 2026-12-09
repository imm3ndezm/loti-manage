import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import Pagination from "@/components/ui/Pagination";
import QueryStatus from "@/components/ui/QueryStatus";
import Table from "@/components/ui/Table";
import ReceiptModal from "@/modules/collection/components/ReceiptModal";
import { getPayments, paymentKeys } from "@/modules/payments/api";
import CorrectionDialog from "@/modules/payments/components/CorrectionDialog";
import PaymentRowActions from "@/modules/payments/components/PaymentRowActions";
import { PAYMENT_COLUMNS } from "@/modules/payments/pages/PaymentsIndex";

// En la ficha del lote no hace falta repetir el lote.
const COLUMNS = PAYMENT_COLUMNS.filter(({ key }) => key !== "lot").map((column) =>
    column.key === "paid_at" ? { ...column, primary: true } : column,
);

/** Pagos de un lote, con su recibo y la corrección. */
export default function LotPayments({ lot }) {
    const [page, setPage] = useState(1);
    const [receipt, setReceipt] = useState(null);
    const [correcting, setCorrecting] = useState(null);
    const filters = { lot_id: lot.id, page };
    const query = useQuery({
        queryKey: paymentKeys.list(filters),
        queryFn: () => getPayments(filters),
        placeholderData: keepPreviousData,
    });

    if (!query.data) {
        return <QueryStatus query={query} loadingLabel="Cargando pagos" errorMessage="No se pudieron cargar los pagos." />;
    }

    const { data: payments, meta } = query.data;

    if (payments.length === 0) {
        return <p className="text-base text-cool-steel-700 lg:text-sm">Este lote todavía no tiene pagos.</p>;
    }

    return (
        <>
            <Table
                caption="Pagos del lote"
                columns={COLUMNS}
                rows={payments}
                actions={(payment) => <PaymentRowActions payment={payment} onReceipt={setReceipt} onCorrect={setCorrecting} />}
            />
            <Pagination meta={meta} onPageChange={setPage} />
            <ReceiptModal payment={receipt} onClose={() => setReceipt(null)} />
            <CorrectionDialog payment={correcting} onClose={() => setCorrecting(null)} />
        </>
    );
}
