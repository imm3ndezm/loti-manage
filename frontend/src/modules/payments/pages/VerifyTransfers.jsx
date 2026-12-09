import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ShieldCheck, X } from "lucide-react";
import { useState } from "react";
import NoteDialog from "@/components/shared/NoteDialog";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import DetailList from "@/components/ui/DetailList";
import EmptyState from "@/components/ui/EmptyState";
import Pagination from "@/components/ui/Pagination";
import QueryStatus from "@/components/ui/QueryStatus";
import TextLink from "@/components/ui/TextLink";
import { fieldErrors } from "@/lib/errors";
import { formatDate, formatDateTime, formatMoney, formatMonth } from "@/lib/format";
import { toast } from "@/lib/toast";
import { collectionKeys } from "@/modules/collection/api";
import { alertKeys } from "@/modules/alerts/api";
import { getPayments, paymentKeys, rejectPayment, verifyPayment } from "@/modules/payments/api";

/**
 * Transferencias por verificar, de la más antigua a la más reciente.
 * La oficina las revisa en el banco y las confirma o rechaza.
 */
export default function VerifyTransfers() {
    const queryClient = useQueryClient();
    const [page, setPage] = useState(1);
    const [confirming, setConfirming] = useState(null);
    const [rejecting, setRejecting] = useState(null);

    const filters = { status: "pending_verification", method: "transfer", page };
    const query = useQuery({
        queryKey: paymentKeys.list(filters),
        queryFn: () => getPayments(filters),
        placeholderData: keepPreviousData,
        refetchInterval: 120_000,
    });

    const done = (message) => () => {
        queryClient.invalidateQueries({ queryKey: paymentKeys.all });
        queryClient.invalidateQueries({ queryKey: collectionKeys.all });
        queryClient.invalidateQueries({ queryKey: alertKeys.all });
        toast.success(message);
        setConfirming(null);
        setRejecting(null);
    };
    const verify = useMutation({ mutationFn: (id) => verifyPayment(id), meta: { toastValidation: true }, onSuccess: done("Transferencia confirmada") });
    const reject = useMutation({ mutationFn: (values) => rejectPayment(values), meta: { toastValidation: true }, onSuccess: done("Transferencia rechazada") });

    if (!query.data) {
        return <QueryStatus query={query} loadingLabel="Cargando transferencias" errorMessage="No se pudieron cargar las transferencias." />;
    }

    const { data: payments, meta } = query.data;

    if (payments.length === 0) {
        return <EmptyState icon={ShieldCheck} message="No hay transferencias por verificar." />;
    }

    return (
        <div className="space-y-4">
            <ul aria-label="Transferencias por verificar" className="grid gap-3 lg:grid-cols-2">
                {payments.map((payment) => (
                    <li key={payment.id}>
                        <Card as="article" className="h-full">
                            <div className="flex items-baseline justify-between gap-2">
                                <TextLink to={`/lots/${payment.lot.id}`} className="text-lg font-semibold tabular-nums">
                                    {payment.lot.code}
                                </TextLink>
                                <p className="text-2xl font-semibold tabular-nums">{formatMoney(payment.amount)}</p>
                            </div>
                            <div className="mt-3">
                                <DetailList
                                items={[
                                    ["Referencia", payment.reference_number],
                                    ["Fecha de la transferencia", formatDate(payment.paid_at)],
                                    ["Cliente", payment.customer],
                                    ["Meses", payment.periods.map(formatMonth).join(", ")],
                                    ["Registró", `${payment.received_by}, ${formatDateTime(payment.created_at)}`],
                                ]}
                                />
                            </div>
                            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                                <Button icon={Check} onClick={() => setConfirming(payment)}>
                                    Confirmar
                                </Button>
                                <Button variant="secondary" icon={X} onClick={() => setRejecting(payment)}>
                                    Rechazar
                                </Button>
                            </div>
                        </Card>
                    </li>
                ))}
            </ul>
            <Pagination meta={meta} onPageChange={setPage} />

            <ConfirmDialog
                open={confirming !== null}
                onClose={() => setConfirming(null)}
                onConfirm={() => verify.mutate(confirming.id)}
                loading={verify.isPending}
                title="Confirmar transferencia"
                description={
                    confirming &&
                    `Confirme solo si la transferencia ${confirming.reference_number} de ${formatMoney(confirming.amount)} ya aparece en el banco. Sus meses quedarán pagados.`
                }
                confirmLabel="Confirmar"
            />
            <NoteDialog
                open={rejecting !== null}
                onClose={() => {
                    reject.reset();
                    setRejecting(null);
                }}
                title="Rechazar transferencia"
                description={
                    rejecting && (
                        <p>
                            La transferencia {rejecting.reference_number} de {formatMoney(rejecting.amount)} quedará
                            rechazada. Sus meses vuelven a deberse, con el recargo que les toque hoy.
                        </p>
                    )
                }
                label="Motivo"
                required
                error={fieldErrors(reject.error).note}
                confirmLabel="Rechazar"
                variant="danger"
                loading={reject.isPending}
                onConfirm={(note) => reject.mutate({ id: rejecting.id, note })}
            />
        </div>
    );
}
