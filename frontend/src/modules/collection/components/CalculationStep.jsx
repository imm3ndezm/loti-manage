import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import useOnline from "@/hooks/useOnline";
import { formatMoney, formatMonth, formatNumber } from "@/lib/format";
import { lateFeeCents, toCents, totalCents } from "@/modules/collection/amounts";
import ActionBar from "@/modules/collection/components/ActionBar";

/** Paso 3: qué meses se pagan y cuánto es. Se elige desde el más antiguo, sin saltarse ninguno. */
/** Lo que suma un cobro: consumo, reconexión y lo que se descontó por estimación. */
function ChargeLines({ charge }) {
    const reconnection = toCents(charge.reconnection_fee ?? "0");
    const consumption = toCents(charge.amount) - reconnection;

    return (
        <>
            {charge.is_estimated && <span className="block text-cool-steel-700">Cobro estimado</span>}
            <span className="flex justify-between gap-2 text-cool-steel-700">
                <span>
                    {formatNumber(charge.consumption_m3)} m³ × {formatMoney(charge.price_per_m3)}
                </span>
                <span className="tabular-nums">{formatMoney(consumption / 100)}</span>
            </span>
            {charge.adjustment_m3 > 0 && (
                <span className="block text-cool-steel-700">
                    Ya se descontaron {formatNumber(charge.adjustment_m3)} m³ cobrados por estimación
                </span>
            )}
            {reconnection > 0 && (
                <span className="flex justify-between gap-2 text-cool-steel-700">
                    Cargo de reconexión
                    <span className="tabular-nums">{formatMoney(reconnection / 100)}</span>
                </span>
            )}
        </>
    );
}

/** payDate: la fecha con la que se calcula el recargo. Hoy, o la del pago anulado que se corrige. */
export default function CalculationStep({ visit, payDate, months, onMonthsChange, onNext, onBack }) {
    const isOnline = useOnline();
    const { charges } = visit;

    return (
        <div className="space-y-4">
            {/* Arriba, para verlo sin desplazarse aunque deba muchos meses. */}
            <Card>
                <p className="text-base">Total a pagar</p>
                <p aria-live="polite" className="text-4xl font-semibold tabular-nums">
                    {formatMoney(totalCents(charges.slice(0, months), payDate) / 100)}
                </p>
            </Card>
            {charges.length > 1 && (
                <p className="text-base">Elija hasta qué mes va a pagar. Siempre se empieza por el más antiguo.</p>
            )}
            <ul aria-label="Meses a pagar" className="space-y-2">
                {charges.map((charge, index) => {
                    const fee = lateFeeCents(charge, payDate);

                    return (
                        <li key={charge.id}>
                            <label className="flex min-h-12 cursor-pointer gap-3 rounded-md border border-cool-steel-200 bg-white p-4 text-base has-checked:border-pale-sky-600">
                                <input
                                    type="checkbox"
                                    checked={index < months}
                                    // El primero siempre se paga; quitar uno quita también los siguientes.
                                    disabled={index === 0}
                                    onChange={(event) => onMonthsChange(event.target.checked ? index + 1 : index)}
                                    className="mt-0.5 size-5 shrink-0 accent-pale-sky-600"
                                />
                                <span className="min-w-0 flex-1 space-y-1">
                                    <span className="flex justify-between gap-2 font-semibold">
                                        {formatMonth(charge.period)}
                                        <span className="tabular-nums">{formatMoney((toCents(charge.amount) + fee) / 100)}</span>
                                    </span>
                                    <ChargeLines charge={charge} />
                                    {fee > 0 && (
                                        <span className="flex justify-between gap-2 text-amber-800">
                                            Recargo por atraso
                                            <span className="tabular-nums">{formatMoney(fee / 100)}</span>
                                        </span>
                                    )}
                                </span>
                            </label>
                        </li>
                    );
                })}
            </ul>
            <ActionBar>
                <Button variant="secondary" size="lg" onClick={onBack}>
                    Cobrar después
                </Button>
                <Button size="lg" className="flex-1 lg:flex-none" disabled={!isOnline} onClick={onNext}>
                    Continuar
                </Button>
            </ActionBar>
        </div>
    );
}
