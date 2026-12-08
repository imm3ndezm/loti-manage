import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import ModalActions from "@/components/ui/ModalActions";
import Select from "@/components/ui/Select";
import { ROLE_LABELS, ROLES } from "@/constants/roles";
import { fieldErrors } from "@/lib/errors";
import { createUser, updateUser, userKeys } from "@/modules/users/api";

const ROLE_OPTIONS = Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }));

/** Sin "user" crea uno nuevo. isSelf bloquea el rol: nadie cambia el suyo. */
export default function UserForm({ user, isSelf = false, onSaved, onCancel }) {
    const queryClient = useQueryClient();
    const [values, setValues] = useState({
        name: user?.name ?? "",
        username: user?.username ?? "",
        email: user?.email ?? "",
        role: user?.role ?? ROLES.COLLECTOR,
    });
    const set = (field, value) => setValues((current) => ({ ...current, [field]: value }));

    const mutation = useMutation({
        mutationFn: () => {
            const payload = { ...values, email: values.email || null };

            return user ? updateUser({ id: user.id, ...payload }) : createUser(payload);
        },
        onSuccess: (result) => {
            queryClient.invalidateQueries({ queryKey: userKeys.all });
            onSaved(result);
        },
    });
    const errors = fieldErrors(mutation.error);

    const submit = (event) => {
        event.preventDefault();
        mutation.mutate();
    };

    return (
        <form onSubmit={submit} noValidate className="space-y-4">
            <FormField label="Nombre completo" error={errors.name}>
                <Input
                    data-autofocus
                    required
                    value={values.name}
                    onChange={(event) => set("name", event.target.value)}
                />
            </FormField>
            <FormField label="Usuario" hint="Con este nombre inicia sesión. Sin espacios." error={errors.username}>
                <Input
                    required
                    autoCapitalize="none"
                    autoComplete="off"
                    spellCheck={false}
                    value={values.username}
                    onChange={(event) => set("username", event.target.value)}
                />
            </FormField>
            <FormField label="Correo (opcional)" error={errors.email}>
                <Input
                    type="email"
                    autoComplete="off"
                    value={values.email}
                    onChange={(event) => set("email", event.target.value)}
                />
            </FormField>
            <FormField label="Rol" hint={isSelf ? "No puede cambiar su propio rol." : undefined} error={errors.role}>
                <Select
                    value={values.role}
                    onChange={(role) => set("role", role)}
                    options={ROLE_OPTIONS}
                    disabled={isSelf}
                />
            </FormField>
            <ModalActions>
                <Button variant="secondary" onClick={onCancel} disabled={mutation.isPending}>
                    Cancelar
                </Button>
                <Button type="submit" loading={mutation.isPending}>
                    {user ? "Guardar cambios" : "Crear usuario"}
                </Button>
            </ModalActions>
        </form>
    );
}
