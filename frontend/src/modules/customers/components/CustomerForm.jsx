import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import ModalActions from "@/components/ui/ModalActions";
import Select from "@/components/ui/Select";
import { fieldErrors } from "@/lib/errors";
import { maskDui, maskPhone } from "@/lib/masks";
import { createCustomer, customerKeys, updateCustomer } from "@/modules/customers/api";
import { DOCUMENT_LABELS, DOCUMENT_TYPES } from "@/modules/customers/constants";
import { lotKeys } from "@/modules/lots/api";

const TYPE_OPTIONS = Object.entries(DOCUMENT_LABELS).map(([value, label]) => ({ value, label }));

/** Sin "customer" crea uno nuevo. onSaved recibe el cliente guardado. */
export default function CustomerForm({ customer, onSaved, onCancel }) {
    const queryClient = useQueryClient();
    const [values, setValues] = useState({
        full_name: customer?.full_name ?? "",
        document_type: customer?.document_type ?? DOCUMENT_TYPES.DUI,
        document_number: customer?.document_number ?? "",
        phone: customer?.phone ?? "",
        email: customer?.email ?? "",
    });
    const isDui = values.document_type === DOCUMENT_TYPES.DUI;
    const set = (changes) => setValues((current) => ({ ...current, ...changes }));

    const mutation = useMutation({
        mutationFn: () => {
            const payload = { ...values, email: values.email || null };

            return customer ? updateCustomer({ id: customer.id, ...payload }) : createCustomer(payload);
        },
        onSuccess: (saved) => {
            queryClient.invalidateQueries({ queryKey: customerKeys.all });
            queryClient.invalidateQueries({ queryKey: lotKeys.all });
            onSaved(saved);
        },
    });
    const errors = fieldErrors(mutation.error);

    const submit = (event) => {
        event.preventDefault();
        mutation.mutate();
    };

    return (
        <form onSubmit={submit} noValidate className="space-y-4">
            <FormField label="Nombre completo" error={errors.full_name}>
                <Input
                    data-autofocus
                    required
                    autoComplete="off"
                    value={values.full_name}
                    onChange={(event) => set({ full_name: event.target.value })}
                />
            </FormField>
            <FormField label="Tipo de documento" error={errors.document_type}>
                {/* Cada tipo tiene su formato: al cambiarlo se vuelve a escribir el número. */}
                <Select
                    value={values.document_type}
                    onChange={(type) => type !== values.document_type && set({ document_type: type, document_number: "" })}
                    options={TYPE_OPTIONS}
                />
            </FormField>
            <FormField label="Número de documento" error={errors.document_number}>
                <Input
                    required
                    autoComplete="off"
                    inputMode={isDui ? "numeric" : "text"}
                    placeholder={isDui ? "00000000-0" : undefined}
                    value={values.document_number}
                    onChange={({ target }) =>
                        set({ document_number: isDui ? maskDui(target.value) : target.value.toUpperCase() })
                    }
                />
            </FormField>
            <FormField label="Teléfono" error={errors.phone}>
                <Input
                    required
                    type="tel"
                    autoComplete="off"
                    inputMode="numeric"
                    placeholder="0000-0000"
                    value={values.phone}
                    onChange={(event) => set({ phone: maskPhone(event.target.value) })}
                />
            </FormField>
            <FormField label="Correo (opcional)" error={errors.email}>
                <Input
                    type="email"
                    autoComplete="off"
                    value={values.email}
                    onChange={(event) => set({ email: event.target.value })}
                />
            </FormField>
            <ModalActions>
                <Button variant="secondary" onClick={onCancel} disabled={mutation.isPending}>
                    Cancelar
                </Button>
                <Button type="submit" loading={mutation.isPending}>
                    {customer ? "Guardar cambios" : "Crear cliente"}
                </Button>
            </ModalActions>
        </form>
    );
}
