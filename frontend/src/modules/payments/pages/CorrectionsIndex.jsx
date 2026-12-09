import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ClipboardPen, X } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import NoteDialog from "@/components/shared/NoteDialog";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import DetailList from "@/components/ui/DetailList";
import EmptyState from "@/components/ui/EmptyState";
import Pagination from "@/components/ui/Pagination";
import QueryStatus from "@/components/ui/QueryStatus";
import Segmented from "@/components/ui/Segmented";
import TextLink from "@/components/ui/TextLink";
import { fieldErrors } from "@/lib/errors";
import { formatDate, formatDateTime, formatMoney, formatMonth } from "@/lib/format";
import { toast } from "@/lib/toast";
import { collectionKeys } from "@/modules/collection/api";
import { methodLabel } from "@/modules/collection/constants";
import { approveCorrection, getCorrections, paymentKeys, rejectCorrection } from "@/modules/payments/api";
import { CorrectionStatusBadge, PaymentStatusBadge } from "@/modules/payments/components/Badges";
import { CORRECTION_STATUSES } from "@/modules/payments/constants";

const TABS = Object.entries(CORRECTION_STATUSES).map(([value, { label }]) => ({
    value,
    label: value === "pending" ? label : `${label}s`,
}));

const DIALOGS = {
    approve: {
        title: "Aprobar corrección",
        label: "Nota",
        required: false,
        confirmLabel: "Aprobar y anular el pago",
        variant: "danger",
        text: (correction) =>
            `El pago de ${formatMoney(correction.payment.amount)} del lote ${correction.payment.lot.code} quedará anulado, pero seguirá visible. Sus meses vuelven a deberse. El pago correcto se registra después desde la visita, con la fecha del pago anulado.`,
    },
    reject: {
        title: "Rechazar corrección",
        label: "Motivo",
        required: true,
        confirmLabel: "Rechazar",
        variant: "primary",
        text: (correction) => `El pago del lote ${correction.payment.lot.code} queda como está.`,
    },
};

/** Siguiente paso de una corrección aprobada: registrar el pago correcto. */
export function ReplacementInfo({ correction }) {
    if (correction.status !== "approved") return null;

    return correction.replacement ? (
        <p className="text-base lg:text-sm">
            Pago correcto registrado en {correction.replacement.lot.code} por{" "}
            {formatMoney(correction.replacement.amount)}.
        </p>
    ) : (
        <TextLink
            to={`/collect?correction=${correction.id}`}
            className="inline-flex min-h-12 items-center text-base lg:min-h-0 lg:text-sm"
        >
            Registrar el pago correcto
        </TextLink>
    );
}

export function CorrectionCard({ correction, children }) {
    const { payment } = correction;

    return (
        <Card as="article" className="h-full space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-lg font-semibold tabular-nums">
                    {payment.lot.code} · {formatMoney(payment.amount)}
                </p>
                <CorrectionStatusBadge status={correction.status} />
            </div>
            <p className="text-base break-words">“{correction.reason}”</p>
            <DetailList
                items={[
                    ["Pidió", `${correction.requested_by}, ${formatDateTime(correction.created_at)}`],
                    ["Pago", `${methodLabel(payment.method)} ${payment.receipt_number ?? payment.reference_number}, ${formatDate(payment.paid_at)}`],
                    ["Meses", payment.periods.map(formatMonth).join(", ")],
                    ["Estado del pago", <PaymentStatusBadge key="status" status={payment.status} />],
                    ...(correction.reviewed_by
                        ? [["Revisó", `${correction.reviewed_by}${correction.review_note ? `: ${correction.review_note}` : ""}`]]
                        : []),
                ]}
            />
            <ReplacementInfo correction={correction} />
            {children}
        </Card>
    );
}

/** Correcciones de pagos: la oficina las aprueba o rechaza. */
export default function CorrectionsIndex() {
    const queryClient = useQueryClient();
    const [params, setParams] = useSearchParams();
    const [dialog, setDialog] = useState(null); // { type, correction }
    const status = params.get("status") ?? "pending";
    const page = Number(params.get("page")) || 1;

    const query = useQuery({
        queryKey: paymentKeys.corrections(status, page),
        queryFn: () => getCorrections(status, page),
        placeholderData: keepPreviousData,
    });

    const mutation = useMutation({
        mutationFn: ({ type, id, note }) => (type === "approve" ? approveCorrection : rejectCorrection)({ id, note }),
        meta: { toastValidation: true },
        onSuccess: (_result, { type }) => {
            queryClient.invalidateQueries({ queryKey: paymentKeys.all });
            queryClient.invalidateQueries({ queryKey: collectionKeys.all });
            toast.success(type === "approve" ? "Corrección aprobada: el pago quedó anulado" : "Corrección rechazada");
            setDialog(null);
        },
    });

    const corrections = query.data?.data;
    const config = DIALOGS[dialog?.type];

    return (
        <div className="space-y-4">
            <Segmented
                label="Estado de las correcciones"
                options={TABS}
                value={status}
                onChange={(value) => setParams({ status: value }, { replace: true })}
            />

            <QueryStatus query={query} loadingLabel="Cargando correcciones" errorMessage="No se pudieron cargar las correcciones." />

            {corrections?.length === 0 && (
                <EmptyState
                    icon={ClipboardPen}
                    message={status === "pending" ? "No hay correcciones por revisar." : "No hay correcciones en esta lista."}
                />
            )}

            {corrections?.length > 0 && (
                <>
                    <ul aria-label="Correcciones" className="grid gap-3 lg:grid-cols-2">
                        {corrections.map((correction) => (
                            <li key={correction.id}>
                                <CorrectionCard correction={correction}>
                                    {correction.status === "pending" && (
                                        <div className="flex flex-col gap-2 sm:flex-row">
                                            <Button icon={Check} onClick={() => setDialog({ type: "approve", correction })}>
                                                Aprobar
                                            </Button>
                                            <Button
                                                variant="secondary"
                                                icon={X}
                                                onClick={() => setDialog({ type: "reject", correction })}
                                            >
                                                Rechazar
                                            </Button>
                                        </div>
                                    )}
                                </CorrectionCard>
                            </li>
                        ))}
                    </ul>
                    <Pagination
                        meta={query.data.meta}
                        onPageChange={(next) => setParams({ status, page: next }, { replace: true })}
                    />
                </>
            )}

            <NoteDialog
                open={dialog !== null}
                onClose={() => {
                    mutation.reset();
                    setDialog(null);
                }}
                title={config?.title}
                description={dialog && <p>{config.text(dialog.correction)}</p>}
                label={config?.label}
                required={config?.required}
                error={fieldErrors(mutation.error).note}
                confirmLabel={config?.confirmLabel}
                variant={config?.variant}
                loading={mutation.isPending}
                onConfirm={(note) => mutation.mutate({ type: dialog.type, id: dialog.correction.id, note })}
            />
        </div>
    );
}
