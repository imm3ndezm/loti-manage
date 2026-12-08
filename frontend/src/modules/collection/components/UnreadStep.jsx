import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import RadioList from "@/components/ui/RadioList";
import Textarea from "@/components/ui/Textarea";
import useOnline from "@/hooks/useOnline";
import { fieldErrors } from "@/lib/errors";
import { reportUnread } from "@/modules/collection/api";
import ActionBar from "@/modules/collection/components/ActionBar";
import { UNREAD_REASONS } from "@/modules/collection/constants";

/** El medidor no se pudo leer: no hay cobro este mes y el lote queda en alerta. */
export default function UnreadStep({ visit, onSaved, onRejected, onBack }) {
    const isOnline = useOnline();
    const [reason, setReason] = useState(null);
    const [note, setNote] = useState("");

    const mutation = useMutation({
        mutationFn: () => reportUnread({ lotId: visit.lot.id, reason, note }),
        onSuccess: onSaved,
        onError: onRejected,
    });
    const errors = fieldErrors(mutation.error);

    const submit = (event) => {
        event.preventDefault();
        if (!mutation.isPending) mutation.mutate();
    };

    return (
        <form onSubmit={submit} noValidate className="space-y-4">
            <Alert tone="danger">{errors.lot}</Alert>
            <p className="text-base">
                Este mes no se cobrará consumo. Cuando se pueda leer, se cobrará todo lo acumulado.
            </p>
            <RadioList label="Motivo" options={UNREAD_REASONS} value={reason} onChange={setReason} error={errors.reason} />
            <FormField label={reason === "other" ? "Explique el motivo" : "Nota (opcional)"} error={errors.note}>
                <Textarea rows={2} maxLength={255} value={note} onChange={(event) => setNote(event.target.value)} />
            </FormField>
            <ActionBar>
                <Button variant="secondary" size="lg" onClick={onBack} disabled={mutation.isPending}>
                    Volver
                </Button>
                <Button
                    type="submit"
                    size="lg"
                    className="flex-1 lg:flex-none"
                    loading={mutation.isPending}
                    disabled={!isOnline || !reason}
                >
                    Guardar reporte
                </Button>
            </ActionBar>
        </form>
    );
}
