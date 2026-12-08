import { CloudOff } from "lucide-react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import useAuth from "@/hooks/useAuth";
import { needsSetup } from "@/modules/auth/setup";

/**
 * Solo mejora la experiencia: quien protege los datos es Laravel, en cada petición.
 */
export default function ProtectedRoute({ roles }) {
    const { user, loading, failed, retry } = useAuth();
    const location = useLocation();

    if (loading) return null;

    if (failed) {
        return (
            <div className="p-4">
                <EmptyState
                    icon={CloudOff}
                    message="No se pudo conectar. Revise su conexión e intente de nuevo."
                    action={<Button onClick={() => retry()}>Reintentar</Button>}
                />
            </div>
        );
    }

    if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
    if (needsSetup(user)) return <Navigate to="/account-setup" replace />;
    if (roles && !roles.includes(user.role)) return <Navigate to="/forbidden" replace />;

    return <Outlet />;
}
