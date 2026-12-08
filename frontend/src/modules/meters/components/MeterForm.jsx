import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import ModalActions from "@/components/ui/ModalActions";
import { fieldErrors } from "@/lib/errors";
import { today } from "@/lib/format";
import { maskInteger } from "@/lib/masks";
import { registerMeter, updateMeter } from "@/modules/meters/api";

/** Sin "meter" registra el primero del lote; con él, corrige sus datos. */
export default function MeterForm({ lotId, meter, onSaved, onCancel }) {
    const [values, setValues] = useState({
        serial_number: meter?.serial_number ?? "",
        initial_reading: String(meter?.initial_reading ?? 0),
        installed_at: meter?.installed_at ?? today(),
    });
    const set = (changes) => setValues((current) => ({ ...current, ...changes }));

    const mutation = useMutation({
        mutationFn: () => (meter ? updateMeter({ id: meter.id, ...values }) : registerMeter({ lotId, ...values })),
        onSuccess: onSaved,
    });
    const errors = fieldErrors(mutation.error);

    const submit = (event) => {
        event.preventDefault();
        mutation.mutate();
    };

    return (
        <form onSubmit={submit} noValidate className="space-y-4">
            <FormField label="Número de medidor" error={errors.serial_number}>
                <Input
                    data-autofocus
                    required
                    autoComplete="off"
                    value={values.serial_number}
                    onChange={(event) => set({ serial_number: event.target.value.toUpperCase() })}
                />
            </FormField>
            <FormField
                label="Lectura inicial (m³)"
                hint="Si el medidor ya estaba en uso, ingrese la última lectura ya cobrada. El primer cobro cuenta desde aquí."
                error={errors.initial_reading}
            >
                <Input
                    required
                    inputMode="numeric"
                    autoComplete="off"
                    value={values.initial_reading}
                    onChange={(event) => set({ initial_reading: maskInteger(event.target.value) })}
                />
            </FormField>
            <FormField label="Fecha de instalación" error={errors.installed_at}>
                <Input
                    required
                    type="date"
                    max={today()}
                    value={values.installed_at}
                    onChange={(event) => set({ installed_at: event.target.value })}
                />
            </FormField>
            <ModalActions>
                <Button variant="secondary" onClick={onCancel} disabled={mutation.isPending}>
                    Cancelar
                </Button>
                <Button type="submit" loading={mutation.isPending}>
                    {meter ? "Guardar cambios" : "Registrar medidor"}
                </Button>
            </ModalActions>
        </form>
    );
}
