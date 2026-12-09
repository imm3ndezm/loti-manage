import { useMutation, useQueryClient } from "@tanstack/react-query";
import NoteDialog from "@/components/shared/NoteDialog";
import { fieldErrors } from "@/lib/errors";
import { formatDate, formatMoney } from "@/lib/format";
import { toast } from "@/lib/toast";
import { collectionKeys } from "@/modules/collection/api";
import { paymentKeys, requestCorrection } from "@/modules/payments/api";

/** Pedir la corrección de un pago equivocado. payment: el pago, o null para cerrar. */
export default function CorrectionDialog({ payment, onClose }) {
    const queryClient = useQueryClient();
    const mutation = useMutation({
        mutationFn: (reason) => requestCorrection({ payment_id: payment.id, reason }),
        meta: { toastValidation: true },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: paymentKeys.all });
            queryClient.invalidateQueries({ queryKey: collectionKeys.all });
            toast.success("Corrección enviada a la oficina");
            onClose();
        },
    });

    return (
        <NoteDialog
            open={payment !== null}
            onClose={() => {
                mutation.reset();
                onClose();
            }}
            title="Pedir corrección del pago"
            description={
                payment && (
                    <>
                        <p>
                            Pago de {formatMoney(payment.amount)} del lote {payment.lot.code}, del{" "}
                            {formatDate(payment.paid_at)}.
                        </p>
                        <p>
                            Los pagos no se borran. Si la oficina aprueba la corrección, este pago queda anulado y sus
                            meses vuelven a deberse. Después se registra el pago correcto.
                        </p>
                    </>
                )
            }
            label="Qué está mal"
            required
            error={fieldErrors(mutation.error).reason}
            confirmLabel="Enviar corrección"
            loading={mutation.isPending}
            onConfirm={(reason) => mutation.mutate(reason)}
        />
    );
}
