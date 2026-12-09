import { LogOut } from "lucide-react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { ROLE_LABELS } from "@/constants/roles";
import useAuth from "@/hooks/useAuth";
import PasswordForm from "@/modules/auth/components/PasswordForm";
import MyCorrections from "@/modules/profile/components/MyCorrections";
import TwoFactorCard from "@/modules/profile/components/TwoFactorCard";

export default function Profile() {
    const { user, logout } = useAuth();

    return (
        <div className="max-w-2xl space-y-4">
            <Card as="section" title={user.name}>
                <dl className="space-y-1 text-base lg:text-sm">
                    <div className="flex gap-2">
                        <dt className="text-cool-steel-600">Usuario:</dt>
                        <dd>{user.username}</dd>
                    </div>
                    <div className="flex gap-2">
                        <dt className="text-cool-steel-600">Rol:</dt>
                        <dd>{ROLE_LABELS[user.role]}</dd>
                    </div>
                </dl>
                <Button variant="secondary" icon={LogOut} onClick={logout} className="mt-4 w-full sm:w-auto">
                    Cerrar sesión
                </Button>
            </Card>
            <Card
                as="section"
                title="Cambiar contraseña"
                description="Al cambiarla se cierran sus sesiones en otros dispositivos."
            >
                <PasswordForm />
            </Card>
            <MyCorrections />
            <TwoFactorCard />
        </div>
    );
}
