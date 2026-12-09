import { Ban, Calculator, EyeOff, Hourglass, Undo2 } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import DetailList from "@/components/ui/DetailList";
import useOnline from "@/hooks/useOnline";
import { formatDate, formatMoney, formatMonth, formatNumber } from "@/lib/format";
import { lateFeeCents, toCents, totalCents } from "@/modules/collection/amounts";
import ActionBar from "@/modules/collection/components/ActionBar";
import { ChargeBadge, ReadingBadge, ServiceBadge } from "@/modules/collection/components/StatusBadges";
import { unreadReasonLabel } from "@/modules/collection/constants";

/** Paso 1: de quién es el lote, si ya se leyó este mes y cuánto debe. */
export default function DetailsStep({ visit, correction, correctionError, onStep }) {
    const payDate = correction?.payment.paid_at ?? visit.today;
    const isOnline = useOnline();
    const { lot, reading, charges, unverified_payments: unverified } = visit;
    const customer = lot.payer ?? lot.owner;
    const hasService = lot.service_status === "active";
    const isComplete = lot.missing.length === 0;
    const isRead = reading?.status === "read";
    const canRead = hasService && isComplete && (!reading || reading.status === "unread");
    // Un lote cortado o sin servicio no se lee, pero su deuda sí se cobra.
    const canCharge = customer !== null && charges.length > 0;

    return (
        <div className="space-y-4">
            <Card as="section">
                <div className="mb-4 flex flex-wrap gap-1 empty:hidden">
                    <ServiceBadge status={lot.service_status} />
                    {hasService && isComplete && <ReadingBadge status={reading?.status} />}
                </div>
                <DetailList
                    items={[
                        ["Cliente", customer?.full_name ?? "Sin asignar"],
                        ["Teléfono", customer?.phone ?? "—"],
                        ["Medidor", lot.meter?.serial_number ?? "Sin asignar"],
                        ["Lotificación", lot.subdivision.name],
                    ]}
                />
            </Card>

            {correction && (
                <Alert icon={Undo2}>
                    Pago correcto de una corrección. En efectivo se registra con fecha{" "}
                    {formatDate(correction.payment.paid_at)}, la del pago anulado de {correction.payment.lot.code}, y los
                    montos se calculan con esa fecha. Una transferencia lleva su propia fecha.
                </Alert>
            )}
            {correctionError && (
                <Alert tone="warning" icon={Undo2}>
                    {correctionError} Si cobra ahora, se registra como un pago normal, con la fecha de hoy.
                </Alert>
            )}
            {!hasService && (
                <Alert tone="danger" icon={Ban}>
                    Este lote no tiene el servicio activo. No se lee, pero su deuda sí se puede cobrar.
                </Alert>
            )}
            {hasService && !isComplete && (
                <Alert tone="warning">
                    A este lote le falta el propietario o el medidor. Pida a la oficina que lo complete.
                </Alert>
            )}
            {reading?.status === "estimated" && (
                <Alert icon={Calculator}>
                    Este mes se cobró un estimado de {formatNumber(reading.consumption)} m³. La lectura real se registra el
                    próximo mes y se le descuenta lo estimado.
                </Alert>
            )}
            {reading?.status === "unread" && (
                <Alert tone="warning" icon={EyeOff}>
                    Este mes no se pudo leer: {unreadReasonLabel(reading.unread_reason).toLowerCase()}
                    {reading.note && ` (${reading.note})`}. Si ya puede leerlo, ingrese la lectura.
                </Alert>
            )}

            {isRead && (
                <Card as="section" title={`Lectura de ${formatMonth(visit.period).toLowerCase()}`}>
                    <DetailList
                        items={[
                            ["Lectura", `${formatNumber(reading.value)} m³`],
                            ["Consumo", `${formatNumber(reading.consumption)} m³`],
                        ]}
                    />
                    {visit.can_correct && (
                        <Button variant="secondary" className="mt-4 w-full lg:w-auto" onClick={() => onStep("reading")}>
                            Corregir lectura
                        </Button>
                    )}
                </Card>
            )}

            <Card as="section" title="Meses pendientes">
                {charges.length === 0 ? (
                    <p className="text-base">No debe ningún mes.</p>
                ) : (
                    <>
                        <ul className="space-y-3">
                            {charges.map((charge) => (
                                <li key={charge.id} className="flex items-start justify-between gap-3 text-base">
                                    <div className="space-y-1">
                                        <p>{formatMonth(charge.period)}</p>
                                        <ChargeBadge status={charge.status} />
                                    </div>
                                    <span className="tabular-nums">
                                        {formatMoney((toCents(charge.amount) + lateFeeCents(charge, payDate)) / 100)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                        <p className="mt-3 flex justify-between border-t border-cool-steel-200 pt-3 text-lg font-semibold">
                            Total <span className="tabular-nums">{formatMoney(totalCents(charges, payDate) / 100)}</span>
                        </p>
                    </>
                )}
            </Card>

            {unverified.map((payment) => (
                <Alert key={payment.id} icon={Hourglass}>
                    Transferencia por verificar de {formatMoney(payment.amount)}, referencia {payment.reference_number}:{" "}
                    {payment.periods.map(formatMonth).join(", ")}.
                </Alert>
            ))}

            {canRead && (
                <div className="flex flex-col gap-2 lg:flex-row">
                    {canCharge && (
                        <Button variant="secondary" size="lg" onClick={() => onStep("calculation")}>
                            Cobrar solo la deuda
                        </Button>
                    )}
                    {!reading && (
                        <Button variant="secondary" size="lg" onClick={() => onStep("unread")}>
                            No se pudo leer el medidor
                        </Button>
                    )}
                </div>
            )}

            {(canRead || canCharge) && (
                <ActionBar>
                    <Button
                        size="lg"
                        className="flex-1 lg:flex-none"
                        disabled={!isOnline}
                        onClick={() => onStep(canRead ? "reading" : "calculation")}
                    >
                        {canRead ? "Ingresar lectura" : "Cobrar"}
                    </Button>
                </ActionBar>
            )}
        </div>
    );
}
