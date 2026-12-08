import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import { fieldErrors } from "@/lib/errors";
import { confirmPassword } from "@/modules/auth/api";

/** Pide la contraseña antes de una acción delicada y luego la ejecuta. */
export default function ConfirmPasswordForm({ action, onDone, submitLabel = "Continuar", variant = "primary" }) {
    const [password, setPassword] = useState("");

    const mutation = useMutation({
        mutationFn: async () => {
            await confirmPassword(password);

            return action();
        },
        onSuccess: onDone,
    });

    const submit = (event) => {
        event.preventDefault();
        mutation.mutate();
    };

    return (
        <form onSubmit={submit} noValidate className="space-y-4">
            <FormField label="Confirme su contraseña" error={fieldErrors(mutation.error).password}>
                <Input
                    data-autofocus
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                />
            </FormField>
            <Button type="submit" variant={variant} loading={mutation.isPending} className="w-full">
                {submitLabel}
            </Button>
        </form>
    );
}
