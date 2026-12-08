import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UserPlus, X } from "lucide-react";
import { useState } from "react";
import CustomerPicker from "@/components/shared/CustomerPicker";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import ModalActions from "@/components/ui/ModalActions";
import { fieldErrors } from "@/lib/errors";
import { maskCode, maskInteger } from "@/lib/masks";
import { customerKeys } from "@/modules/customers/api";
import CustomerForm from "@/modules/customers/components/CustomerForm";
import { lotKeys, updateLot } from "@/modules/lots/api";
import { subdivisionKeys } from "@/modules/subdivisions/api";

/** Manzana, número, propietario y responsable de pago. Permite crear un cliente sin salir. */
export default function LotForm({ lot, onSaved, onCancel }) {
    const queryClient = useQueryClient();
    const [values, setValues] = useState({
        block: lot.block,
        number: String(lot.number),
        owner: lot.owner,
        payer: lot.payer,
    });
    const [creatingFor, setCreatingFor] = useState(null); // "owner" o "payer"
    const set = (changes) => setValues((current) => ({ ...current, ...changes }));

    const mutation = useMutation({
        mutationFn: () =>
            updateLot({
                id: lot.id,
                block: values.block,
                number: values.number,
                owner_id: values.owner?.id ?? null,
                payer_id: values.payer?.id ?? null,
            }),
        onSuccess: () => {
            [lotKeys.all, customerKeys.all, subdivisionKeys.all].forEach((queryKey) =>
                queryClient.invalidateQueries({ queryKey }),
            );
            onSaved();
        },
    });
    const errors = fieldErrors(mutation.error);

    if (creatingFor) {
        return (
            <CustomerForm
                onCancel={() => setCreatingFor(null)}
                onSaved={(customer) => {
                    set({ [creatingFor]: customer });
                    setCreatingFor(null);
                }}
            />
        );
    }

    const submit = (event) => {
        event.preventDefault();
        mutation.mutate();
    };

    const customerField = (name, label, hint) => (
        <div>
            <FormField label={label} hint={hint} error={errors[`${name}_id`]}>
                <CustomerPicker value={values[name]} onChange={(customer) => set({ [name]: customer })} />
            </FormField>
            <div className="mt-1 flex flex-wrap gap-1">
                <Button variant="ghost" icon={UserPlus} onClick={() => setCreatingFor(name)}>
                    Crear {label.toLowerCase()}
                </Button>
                {values[name] && (
                    <Button variant="ghost" icon={X} onClick={() => set({ [name]: null })}>
                        Quitar {label.toLowerCase()}
                    </Button>
                )}
            </div>
        </div>
    );

    return (
        <form onSubmit={submit} noValidate className="space-y-4">
            {customerField("owner", "Propietario")}
            {customerField("payer", "Responsable de pago", "Solo si paga otra persona. Si no, paga el propietario.")}
            <div className="grid grid-cols-2 gap-2">
                <FormField label="Manzana" error={errors.block}>
                    <Input
                        required
                        autoComplete="off"
                        value={values.block}
                        onChange={(event) => set({ block: maskCode(event.target.value) })}
                    />
                </FormField>
                <FormField label="Número" error={errors.number}>
                    <Input
                        required
                        inputMode="numeric"
                        autoComplete="off"
                        value={values.number}
                        onChange={(event) => set({ number: maskInteger(event.target.value) })}
                    />
                </FormField>
            </div>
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
