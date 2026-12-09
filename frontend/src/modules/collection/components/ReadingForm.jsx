import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import Alert from "@/components/ui/Alert";
import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import Textarea from "@/components/ui/Textarea";
import { fieldErrors } from "@/lib/errors";
import { formatNumber } from "@/lib/format";
import { maskInteger } from "@/lib/masks";
import { correctReading, saveReading } from "@/modules/collection/api";

/**
 * Registra la lectura del mes o, con "reading", la corrige.
 *
 * "carried" es el consumo de medidores ya retirados; si no se conoce, no se muestra el consumo.
 * "actions" recibe si se está guardando y devuelve los botones.
 */
export default function ReadingForm({ lotId, reading, previous, carried, onSaved, onRejected, actions }) {
    const [value, setValue] = useState(String(reading?.value ?? ""));
    const [note, setNote] = useState(reading?.note ?? "");

    const isLower = value !== "" && Number(value) < previous;
    const consumption = carried + (isLower ? 0 : Number(value) - previous);

    const mutation = useMutation({
        mutationFn: () => {
            const values = { value, note: isLower ? note : "" };

            return reading ? correctReading({ readingId: reading.id, ...values }) : saveReading({ lotId, ...values });
        },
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
                Lectura anterior: <strong className="text-lg tabular-nums">{formatNumber(previous)}</strong> m³
            </p>
            <FormField label="Lectura actual (m³)" error={errors.value}>
                <Input
                    data-autofocus
                    autoFocus
                    required
                    inputMode="numeric"
                    enterKeyHint="done"
                    autoComplete="off"
                    value={value}
                    onChange={(event) => setValue(maskInteger(event.target.value))}
                    className="h-16! text-3xl! font-semibold tabular-nums"
                />
            </FormField>
            {isLower && (
                <FormField
                    label="¿Por qué es menor que la anterior?"
                    hint="No se cobrará consumo de este medidor y el supervisor la revisará. Si el medidor se cambió, avise a la oficina antes de guardar."
                    error={errors.note}
                >
                    <Textarea required rows={2} maxLength={255} value={note} onChange={(event) => setNote(event.target.value)} />
                </FormField>
            )}
            {carried !== undefined && (
                <div aria-live="polite" className="rounded-md border border-cool-steel-200 bg-white p-4 text-base">
                    Consumo:{" "}
                    <strong className="text-2xl tabular-nums">{value === "" ? "—" : `${formatNumber(consumption)} m³`}</strong>
                    {carried > 0 && (
                        <p className="mt-1 text-cool-steel-700">
                            Incluye {formatNumber(carried)} m³ del medidor anterior.
                        </p>
                    )}
                </div>
            )}
            {actions({ isPending: mutation.isPending, isEmpty: value === "" })}
        </form>
    );
}
