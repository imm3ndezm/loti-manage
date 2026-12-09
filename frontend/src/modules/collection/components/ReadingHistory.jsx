import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Pencil } from "lucide-react";
import { useState } from "react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import ModalActions from "@/components/ui/ModalActions";
import Pagination from "@/components/ui/Pagination";
import QueryStatus from "@/components/ui/QueryStatus";
import Table from "@/components/ui/Table";
import { formatMoney, formatMonth, formatNumber } from "@/lib/format";
import { toast } from "@/lib/toast";
import { collectionKeys, getReadings } from "@/modules/collection/api";
import ReadingForm from "@/modules/collection/components/ReadingForm";
import ReceiptModal from "@/modules/collection/components/ReceiptModal";
import { ChargeBadge, ReadingBadge } from "@/modules/collection/components/StatusBadges";
import { unreadReasonLabel } from "@/modules/collection/constants";

const number = (value) => (value === null ? "—" : formatNumber(value));

const COLUMNS = [
    { key: "period", header: "Mes", primary: true, render: ({ period }) => formatMonth(period) },
    { key: "previous_value", header: "Anterior", align: "right", render: (reading) => number(reading.previous_value) },
    { key: "value", header: "Lectura", align: "right", render: ({ value }) => number(value) },
    { key: "consumption", header: "Consumo (m³)", align: "right", render: ({ consumption }) => number(consumption) },
    {
        key: "total",
        header: "Total",
        align: "right",
        render: ({ charge }) => (charge ? formatMoney(charge.total) : "—"),
    },
    {
        key: "status",
        header: "Estado",
        render: ({ charge, status }) => (charge ? <ChargeBadge status={charge.status} /> : <ReadingBadge status={status} />),
    },
    {
        key: "note",
        header: "Nota",
        render: ({ unread_reason, note }) => [unreadReasonLabel(unread_reason), note].filter(Boolean).join(": ") || "—",
    },
    { key: "recorded_by", header: "Registró" },
];

/** Lecturas y cobros de un lote. La última se corrige mientras no tenga pagos. */
export default function ReadingHistory({ lot }) {
    const queryClient = useQueryClient();
    const [page, setPage] = useState(1);
    const [correcting, setCorrecting] = useState(null);
    const [receipt, setReceipt] = useState(null);
    const query = useQuery({
        queryKey: collectionKeys.readings(lot.id, page),
        queryFn: () => getReadings(lot.id, page),
        placeholderData: keepPreviousData,
    });

    if (!query.data) {
        return (
            <QueryStatus query={query} loadingLabel="Cargando lecturas" errorMessage="No se pudieron cargar las lecturas." />
        );
    }

    const { data: readings, meta } = query.data;

    if (readings.length === 0) {
        return <p className="text-base text-cool-steel-700 lg:text-sm">Este lote todavía no tiene lecturas.</p>;
    }

    const onCancel = () => setCorrecting(null);

    return (
        <>
            <Table
                caption="Lecturas y cobros"
                columns={COLUMNS}
                rows={readings}
                actions={(reading) => {
                    if (reading.id === meta.correctable_id) {
                        return (
                            <Button variant="ghost" icon={Pencil} onClick={() => setCorrecting(reading)}>
                                Corregir
                            </Button>
                        );
                    }

                    return (
                        reading.charge?.payment_id && (
                            <Button
                                variant="ghost"
                                icon={FileText}
                                aria-label={`Recibo de ${formatMonth(reading.period)}`}
                                onClick={() => setReceipt({ id: reading.charge.payment_id, lot })}
                            >
                                Recibo
                            </Button>
                        )
                    );
                }}
            />
            <Pagination meta={meta} onPageChange={setPage} />

            <Modal
                open={correcting !== null}
                onClose={onCancel}
                title={correcting && `Corregir lectura de ${formatMonth(correcting.period).toLowerCase()}`}
            >
                {correcting && (
                    <ReadingForm
                        reading={correcting}
                        previous={correcting.previous_value}
                        onSaved={() => {
                            onCancel();
                            queryClient.invalidateQueries({ queryKey: collectionKeys.all });
                            toast.success("Lectura corregida");
                        }}
                        actions={({ isPending, isEmpty }) => (
                            <ModalActions>
                                <Button variant="secondary" onClick={onCancel} disabled={isPending}>
                                    Cancelar
                                </Button>
                                <Button type="submit" loading={isPending} disabled={isEmpty}>
                                    Guardar corrección
                                </Button>
                            </ModalActions>
                        )}
                    />
                )}
            </Modal>
            <ReceiptModal payment={receipt} onClose={() => setReceipt(null)} />
        </>
    );
}
