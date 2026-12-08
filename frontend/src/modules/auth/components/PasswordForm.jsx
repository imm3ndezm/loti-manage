import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import { fieldErrors } from "@/lib/errors";
import { toast } from "@/lib/toast";
import { updatePassword } from "@/modules/auth/api";

const EMPTY = { current_password: "", password: "", password_confirmation: "" };

export default function PasswordForm({ currentLabel = "Contraseña actual", onSaved }) {
    const [values, setValues] = useState(EMPTY);
    const set = (field) => (event) => setValues((current) => ({ ...current, [field]: event.target.value }));

    const mutation = useMutation({
        mutationFn: updatePassword,
        onSuccess: async () => {
            setValues(EMPTY);
            toast.success("Contraseña cambiada");
            await onSaved?.();
        },
    });
    const errors = fieldErrors(mutation.error);

    const submit = (event) => {
        event.preventDefault();
        mutation.mutate(values);
    };

    return (
        <form onSubmit={submit} noValidate className="space-y-4">
            <FormField label={currentLabel} error={errors.current_password}>
                <Input
                    type="password"
                    autoComplete="current-password"
                    required
                    value={values.current_password}
                    onChange={set("current_password")}
                />
            </FormField>
            <FormField label="Contraseña nueva" hint="Use 10 caracteres o más." error={errors.password}>
                <Input
                    type="password"
                    autoComplete="new-password"
                    required
                    value={values.password}
                    onChange={set("password")}
                />
            </FormField>
            <FormField label="Repita la contraseña nueva">
                <Input
                    type="password"
                    autoComplete="new-password"
                    required
                    value={values.password_confirmation}
                    onChange={set("password_confirmation")}
                />
            </FormField>
            <Button type="submit" loading={mutation.isPending} className="w-full sm:w-auto">
                Cambiar contraseña
            </Button>
        </form>
    );
}
