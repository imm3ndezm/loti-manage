import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import ModalActions from "@/components/ui/ModalActions";
import { fieldErrors } from "@/lib/errors";
import { maskCode } from "@/lib/masks";
import { lotKeys } from "@/modules/lots/api";
import { subdivisionKeys, updateSubdivision } from "@/modules/subdivisions/api";
import DueDaySelect from "@/modules/subdivisions/components/DueDaySelect";

export default function EditSubdivisionForm({ subdivision, onSaved, onCancel }) {
    const queryClient = useQueryClient();
    const [values, setValues] = useState({
        name: subdivision.name,
        code: subdivision.code,
        payment_due_day: subdivision.payment_due_day,
    });
    const hasLots = subdivision.lots_count > 0;
    const set = (changes) => setValues((current) => ({ ...current, ...changes }));

    const mutation = useMutation({
        mutationFn: () => updateSubdivision({ id: subdivision.id, ...values }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: subdivisionKeys.all });
            queryClient.invalidateQueries({ queryKey: lotKeys.all });
            onSaved();
        },
    });
    const errors = fieldErrors(mutation.error);

    const submit = (event) => {
        event.preventDefault();
        mutation.mutate();
    };

    return (
        <form onSubmit={submit} noValidate className="space-y-4">
            <FormField label="Nombre" error={errors.name}>
                <Input
                    data-autofocus
                    required
                    value={values.name}
                    onChange={(event) => set({ name: event.target.value })}
                />
            </FormField>
            <FormField
                label="Código"
                hint={hasLots ? "No se puede cambiar porque ya es parte del código de los lotes." : undefined}
                error={errors.code}
            >
                <Input
                    required
                    disabled={hasLots}
                    value={values.code}
                    onChange={(event) => set({ code: maskCode(event.target.value) })}
                />
            </FormField>
            <FormField
                label="Fecha límite de pago"
                hint="El cambio aplica solo a los cobros nuevos."
                error={errors.payment_due_day}
            >
                <DueDaySelect value={values.payment_due_day} onChange={(payment_due_day) => set({ payment_due_day })} />
            </FormField>
            <ModalActions>
                <Button variant="secondary" onClick={onCancel} disabled={mutation.isPending}>
                    Cancelar
                </Button>
                <Button type="submit" loading={mutation.isPending}>
                    Guardar cambios
                </Button>
            </ModalActions>
        </form>
    );
}
