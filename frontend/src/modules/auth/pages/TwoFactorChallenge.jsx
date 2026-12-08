import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import { canVisit } from "@/constants/navigation";
import useAuth from "@/hooks/useAuth";
import { fieldErrors } from "@/lib/errors";
import { submitTwoFactorChallenge } from "@/modules/auth/api";
import AuthScreen from "@/modules/auth/components/AuthScreen";

export default function TwoFactorChallenge() {
    const { user, loading, refreshUser } = useAuth();
    const { state } = useLocation();
    const [useRecovery, setUseRecovery] = useState(false);
    const [code, setCode] = useState("");
    const field = useRecovery ? "recovery_code" : "code";

    const mutation = useMutation({
        mutationFn: async () => {
            await submitTwoFactorChallenge({ [field]: code.replace(/\s/g, "") });
            await refreshUser();
        },
    });

    if (loading) return null;
    if (user) return <Navigate to={canVisit(user.role, state?.from ?? "") ? state.from : "/"} replace />;

    const submit = (event) => {
        event.preventDefault();
        mutation.mutate();
    };

    const toggle = () => {
        setUseRecovery((current) => !current);
        setCode("");
        mutation.reset();
    };

    return (
        <AuthScreen
            title="Verificación en dos pasos"
            description={
                useRecovery
                    ? "Ingrese uno de sus códigos de recuperación."
                    : "Ingrese el código de su app autenticadora."
            }
        >
            <form onSubmit={submit} noValidate className="space-y-4">
                <FormField
                    key={field}
                    label={useRecovery ? "Código de recuperación" : "Código de 6 dígitos"}
                    error={fieldErrors(mutation.error)[field]}
                >
                    <Input
                        inputMode={useRecovery ? "text" : "numeric"}
                        autoComplete={useRecovery ? "off" : "one-time-code"}
                        autoCapitalize="none"
                        autoFocus
                        required
                        value={code}
                        onChange={(event) => setCode(event.target.value)}
                    />
                </FormField>
                <Button type="submit" size="lg" loading={mutation.isPending} className="w-full">
                    Verificar
                </Button>
                <Button variant="ghost" size="lg" onClick={toggle} className="w-full">
                    {useRecovery ? "Usar la app autenticadora" : "Usar un código de recuperación"}
                </Button>
                <p className="text-center text-sm">
                    <Link to="/login" className="font-medium text-pale-sky-700 underline underline-offset-2">
                        Volver a iniciar sesión
                    </Link>
                </p>
            </form>
        </AuthScreen>
    );
}
