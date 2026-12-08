import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import { canVisit } from "@/constants/navigation";
import useAuth from "@/hooks/useAuth";
import { fieldErrors } from "@/lib/errors";
import { login } from "@/modules/auth/api";
import AuthScreen from "@/modules/auth/components/AuthScreen";

export default function Login() {
    const { user, loading, refreshUser } = useAuth();
    const navigate = useNavigate();
    const { state } = useLocation();
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");

    const mutation = useMutation({
        mutationFn: async () => {
            const twoFactor = await login({ username: username.trim(), password });

            if (twoFactor) {
                navigate("/two-factor", { state });
            } else {
                await refreshUser();
            }
        },
    });
    const errors = fieldErrors(mutation.error);

    if (loading) return null;

    // Vuelve a la pantalla donde estaba, si su rol puede verla.
    if (user) return <Navigate to={canVisit(user.role, state?.from ?? "") ? state.from : "/"} replace />;

    const submit = (event) => {
        event.preventDefault();
        mutation.mutate();
    };

    return (
        <AuthScreen title="Iniciar sesión">
            <form onSubmit={submit} noValidate className="space-y-4">
                <FormField label="Usuario" error={errors.username}>
                    <Input
                        autoComplete="username"
                        autoCapitalize="none"
                        spellCheck={false}
                        autoFocus
                        required
                        value={username}
                        onChange={(event) => setUsername(event.target.value)}
                    />
                </FormField>
                <FormField label="Contraseña" error={errors.password}>
                    <Input
                        type="password"
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                    />
                </FormField>
                <Button type="submit" size="lg" loading={mutation.isPending} className="w-full">
                    Entrar
                </Button>
                <p className="text-center text-sm text-cool-steel-600">
                    Si olvidó su contraseña, pida al administrador que la restablezca.
                </p>
            </form>
        </AuthScreen>
    );
}
