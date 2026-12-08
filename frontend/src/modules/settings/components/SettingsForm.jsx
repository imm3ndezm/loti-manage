import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import Textarea from "@/components/ui/Textarea";
import { USER_KEY } from "@/context/AuthContext";
import { fieldErrors } from "@/lib/errors";
import { maskInteger } from "@/lib/masks";
import { toast } from "@/lib/toast";
import { COMPANY_KEY } from "@/modules/company/api";
import { SETTINGS_KEY, updateSettings } from "@/modules/settings/api";

/** Un grupo de valores con su propio botón. fields: [{ name, label, hint, type: "number" | "textarea" }] */
export default function SettingsForm({ settings, fields }) {
    const queryClient = useQueryClient();
    const [values, setValues] = useState(() =>
        Object.fromEntries(fields.map(({ name }) => [name, String(settings[name] ?? "")])),
    );

    const mutation = useMutation({
        mutationFn: () => updateSettings(values),
        onSuccess: (saved) => {
            queryClient.setQueryData(SETTINGS_KEY, saved);
            // El menú muestra el nombre, y el usuario actual trae el tiempo sin actividad.
            queryClient.invalidateQueries({ queryKey: COMPANY_KEY });
            queryClient.invalidateQueries({ queryKey: USER_KEY });
            toast.success("Configuración guardada");
        },
    });
    const errors = fieldErrors(mutation.error);

    const submit = (event) => {
        event.preventDefault();
        mutation.mutate();
    };

    return (
        <form onSubmit={submit} noValidate className="space-y-4">
            {fields.map(({ name, label, hint, type }) => {
                const Control = type === "textarea" ? Textarea : Input;
                const clean = type === "number" ? maskInteger : (value) => value;

                return (
                    <FormField key={name} label={label} hint={hint} error={errors[name]}>
                        <Control
                            inputMode={type === "number" ? "numeric" : undefined}
                            autoComplete="off"
                            value={values[name]}
                            onChange={({ target }) =>
                                setValues((current) => ({ ...current, [name]: clean(target.value) }))
                            }
                        />
                    </FormField>
                );
            })}
            <Button type="submit" loading={mutation.isPending} className="w-full sm:w-auto">
                Guardar
            </Button>
        </form>
    );
}
