import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import ModalActions from "@/components/ui/ModalActions";
import { fieldErrors } from "@/lib/errors";
import { today } from "@/lib/format";
import { maskInteger } from "@/lib/masks";
import { changeMeter } from "@/modules/meters/api";

/** Cierra el medidor actual y registra el nuevo. */
export default function MeterChangeForm({ lotId, meter, onSaved, onCancel }) {
    const [values, setValues] = useState({
        changed_at: today(),
        final_reading: "",
        removal_reason: "",
        serial_number: "",
        initial_reading: "0",
    });
    const set = (changes) => setValues((current) => ({ ...current, ...changes }));

    const mutation = useMutation({ mutationFn: () => changeMeter({ lotId, ...values }), onSuccess: onSaved });
    const errors = fieldErrors(mutation.error);

    const submit = (event) => {
        event.preventDefault();
        mutation.mutate();
    };

    return (
        <form onSubmit={submit} noValidate className="space-y-4">
            <FormField label={`Lectura final del medidor ${meter.serial_number} (m³)`} error={errors.final_reading}>
                <Input
                    data-autofocus
                    required
                    inputMode="numeric"
                    autoComplete="off"
                    value={values.final_reading}
                    onChange={(event) => set({ final_reading: maskInteger(event.target.value) })}
                />
            </FormField>
            <FormField label="Motivo del cambio" error={errors.removal_reason}>
                <Input
                    required
                    maxLength={255}
                    value={values.removal_reason}
                    onChange={(event) => set({ removal_reason: event.target.value })}
                />
            </FormField>
            <FormField label="Fecha del cambio" error={errors.changed_at}>
                <Input
                    required
                    type="date"
                    min={meter.installed_at}
                    max={today()}
                    value={values.changed_at}
                    onChange={(event) => set({ changed_at: event.target.value })}
                />
            </FormField>
            <FormField label="Número del medidor nuevo" error={errors.serial_number}>
                <Input
                    required
                    autoComplete="off"
                    value={values.serial_number}
                    onChange={(event) => set({ serial_number: event.target.value.toUpperCase() })}
                />
            </FormField>
            <FormField label="Lectura inicial del medidor nuevo (m³)" error={errors.initial_reading}>
                <Input
                    required
                    inputMode="numeric"
                    autoComplete="off"
                    value={values.initial_reading}
                    onChange={(event) => set({ initial_reading: maskInteger(event.target.value) })}
                />
            </FormField>
            <p className="text-sm text-cool-steel-600">
                El medidor anterior queda en el historial y sus datos ya no se pueden editar.
            </p>
            <ModalActions>
                <Button variant="secondary" onClick={onCancel} disabled={mutation.isPending}>
                    Cancelar
                </Button>
                <Button type="submit" loading={mutation.isPending}>
                    Registrar cambio
                </Button>
            </ModalActions>
        </form>
    );
}
