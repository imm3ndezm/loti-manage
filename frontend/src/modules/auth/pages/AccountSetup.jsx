import { useState } from "react";
import { Navigate } from "react-router-dom";
import Button from "@/components/ui/Button";
import useAuth from "@/hooks/useAuth";
import AuthScreen from "@/modules/auth/components/AuthScreen";
import PasswordForm from "@/modules/auth/components/PasswordForm";
import TwoFactorSetup from "@/modules/auth/components/TwoFactorSetup";
import { needsSetup } from "@/modules/auth/setup";

/** Pasos obligatorios antes de usar la app: cambiar la contraseña temporal y activar los dos pasos. */
export default function AccountSetup() {
    const { user, loading, refreshUser, logout } = useAuth();
    // Mantiene la pantalla abierta mientras se muestran los códigos de recuperación.
    const [savingCodes, setSavingCodes] = useState(false);

    if (loading) return null;
    if (!user) return <Navigate to="/login" replace />;
    if (!needsSetup(user) && !savingCodes) return <Navigate to="/" replace />;

    const finish = async () => {
        await refreshUser();
        setSavingCodes(false);
    };

    return (
        <AuthScreen
            title={user.must_change_password ? "Cambie su contraseña" : "Active la verificación en dos pasos"}
            description={
                user.must_change_password
                    ? "Su contraseña es temporal. Elija una nueva para continuar."
                    : "Su cuenta la necesita para proteger los datos de la empresa."
            }
        >
            {user.must_change_password ? (
                <PasswordForm currentLabel="Contraseña temporal" onSaved={refreshUser} />
            ) : (
                <TwoFactorSetup onEnabled={() => setSavingCodes(true)} onDone={finish} />
            )}
            <Button variant="ghost" onClick={logout} className="mt-4 w-full">
                Cerrar sesión
            </Button>
        </AuthScreen>
    );
}
