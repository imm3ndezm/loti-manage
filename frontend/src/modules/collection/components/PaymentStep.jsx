import { useMutation } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { useState } from "react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import RadioList from "@/components/ui/RadioList";
import useCopy from "@/hooks/useCopy";
import useOnline from "@/hooks/useOnline";
import { fieldErrors, isValidationError } from "@/lib/errors";
import { formatMoney, formatMonth } from "@/lib/format";
import { uuid } from "@/lib/uuid";
import { toDecimal, totalCents } from "@/modules/collection/amounts";
import { registerPayment } from "@/modules/collection/api";
import ActionBar from "@/modules/collection/components/ActionBar";
import { PAYMENT_METHODS } from "@/modules/collection/constants";

/** Paso 4: forma de pago. Nada se guarda hasta confirmar el monto. */
export default function PaymentStep({ visit, correction, charges, onPaid, onRejected, onBack }) {
    const isOnline = useOnline();
    const copy = useCopy();
    // El mismo identificador en cada reintento: si la señal falla, el pago no se registra dos veces.
    const [requestId] = useState(uuid);
    const [method, setMethod] = useState("cash");
    const [receiptNumber, setReceiptNumber] = useState("");
    const [reference, setReference] = useState("");
    const [paidAt, setPaidAt] = useState(visit.today);
    const [confirming, setConfirming] = useState(false);

    const isCash = method === "cash";
    // El pago correcto de una corrección lleva la fecha del pago anulado: el error no le cobra recargo al cliente.
    const cashDate = correction?.payment.paid_at ?? visit.today;
    const total = totalCents(charges, isCash ? cashDate : paidAt || visit.today);
    const isComplete = isCash ? receiptNumber.trim() !== "" : reference.trim() !== "" && paidAt !== "";

    const mutation = useMutation({
        mutationFn: () =>
            registerPayment({
                lotId: visit.lot.id,
                request_id: requestId,
                charge_ids: charges.map(({ id }) => id),
                amount: toDecimal(total),
                method,
                ...(isCash ? { receipt_number: receiptNumber } : { reference_number: reference, paid_at: paidAt }),
                ...(correction && { correction_id: correction.id }),
            }),
        onSuccess: onPaid,
        onError: (error) => {
            setConfirming(false);
            // La deuda pudo cambiar mientras la pantalla estaba abierta.
            if (isValidationError(error)) onRejected();
        },
    });
    const errors = fieldErrors(mutation.error);

    const submit = (event) => {
        event.preventDefault();
        if (isOnline && isComplete) setConfirming(true);
    };

    return (
        <form onSubmit={submit} noValidate className="space-y-4">
            <Alert tone="danger">{errors.amount ?? errors.charge_ids ?? errors.lot ?? errors.correction_id ?? errors.paid_at}</Alert>
            <Card>
                <p className="text-base">{charges.map(({ period }) => formatMonth(period)).join(", ")}</p>
                <p aria-live="polite" className="text-4xl font-semibold tabular-nums">
                    {formatMoney(total / 100)}
                </p>
            </Card>
            <RadioList
                label="Forma de pago"
                options={PAYMENT_METHODS}
                value={method}
                onChange={setMethod}
                error={errors.method}
                className="sm:grid-cols-2"
            />
            {isCash ? (
                <FormField label="Número de recibo del talonario" error={errors.receipt_number}>
                    <Input
                        required
                        autoComplete="off"
                        enterKeyHint="done"
                        maxLength={30}
                        value={receiptNumber}
                        onChange={(event) => setReceiptNumber(event.target.value)}
                    />
                </FormField>
            ) : (
                <>
                    {visit.bank_account ? (
                        <Card>
                            <p className="text-base font-medium">Cuenta de la empresa</p>
                            <p className="mt-1 text-base break-words whitespace-pre-line select-all">{visit.bank_account}</p>
                            <Button
                                variant="secondary"
                                icon={Copy}
                                className="mt-3 w-full lg:w-auto"
                                onClick={() => copy(visit.bank_account, "Cuenta copiada")}
                            >
                                Copiar cuenta
                            </Button>
                        </Card>
                    ) : (
                        <Alert tone="warning">
                            La cuenta bancaria no está configurada. El administrador la ingresa en Configuración.
                        </Alert>
                    )}
                    <FormField label="Número de referencia" error={errors.reference_number}>
                        <Input
                            required
                            autoComplete="off"
                            autoCapitalize="characters"
                            enterKeyHint="done"
                            maxLength={50}
                            value={reference}
                            onChange={(event) => setReference(event.target.value.toUpperCase())}
                        />
                    </FormField>
                    <FormField
                        label="Fecha de la transferencia"
                        hint="El recargo se calcula con esta fecha."
                        error={errors.paid_at}
                    >
                        <Input
                            required
                            type="date"
                            max={visit.today}
                            value={paidAt}
                            onChange={(event) => setPaidAt(event.target.value)}
                        />
                    </FormField>
                    <p className="text-base">El pago quedará por verificar hasta que la oficina lo confirme.</p>
                </>
            )}
            <ActionBar>
                <Button variant="secondary" size="lg" onClick={onBack} disabled={mutation.isPending}>
                    Volver
                </Button>
                <Button
                    type="submit"
                    variant="pay"
                    size="lg"
                    className="flex-1 lg:flex-none"
                    disabled={!isOnline || !isComplete}
                >
                    Cobrar {formatMoney(total / 100)}
                </Button>
            </ActionBar>
            <ConfirmDialog
                open={confirming}
                onClose={() => setConfirming(false)}
                onConfirm={() => mutation.mutate()}
                loading={mutation.isPending}
                title={`¿Registrar el pago de ${formatMoney(total / 100)}?`}
                description={`${isCash ? "Efectivo" : "Transferencia"} del lote ${visit.lot.code}. Revise el monto: los pagos no se pueden borrar.`}
                confirmLabel="Registrar pago"
                variant="pay"
            />
        </form>
    );
}
