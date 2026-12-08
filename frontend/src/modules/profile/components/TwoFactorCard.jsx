import { ShieldAlert, ShieldCheck } from "lucide-react";
import { useState } from "react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Modal from "@/components/ui/Modal";
import useAuth from "@/hooks/useAuth";
import { toast } from "@/lib/toast";
import { disableTwoFactor, getRecoveryCodes, regenerateRecoveryCodes } from "@/modules/auth/api";
import ConfirmPasswordForm from "@/modules/auth/components/ConfirmPasswordForm";
import RecoveryCodes from "@/modules/auth/components/RecoveryCodes";
import TwoFactorSetup from "@/modules/auth/components/TwoFactorSetup";

const TITLES = {
    setup: "Activar verificación en dos pasos",
    codes: "Generar códigos de recuperación",
    disable: "Desactivar verificación en dos pasos",
    change: "Cambiar de teléfono",
};

export default function TwoFactorCard() {
    const { user, refreshUser } = useAuth();
    const [dialog, setDialog] = useState(null);
    const [codes, setCodes] = useState(null);
    const enabled = user.two_factor_enabled;

    const close = () => {
        setDialog(null);
        setCodes(null);
    };

    const finish = async (message) => {
        close();
        toast.success(message);
        await refreshUser();
    };

    return (
        <Card
            as="section"
            title="Verificación en dos pasos"
            description="Además de su contraseña, pide un código de su teléfono al iniciar sesión."
        >
            <div className="space-y-4">
                {enabled ? (
                    <Badge tone="success" icon={ShieldCheck}>
                        Activa
                    </Badge>
                ) : (
                    <Badge icon={ShieldAlert}>Inactiva</Badge>
                )}
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                    {!enabled && <Button onClick={() => setDialog("setup")}>Activar</Button>}
                    {enabled && (
                        <Button variant="secondary" onClick={() => setDialog("codes")}>
                            Generar códigos nuevos
                        </Button>
                    )}
                    {enabled && user.two_factor_required && (
                        <Button variant="secondary" onClick={() => setDialog("change")}>
                            Cambiar de teléfono
                        </Button>
                    )}
                    {enabled && !user.two_factor_required && (
                        <Button variant="secondary" onClick={() => setDialog("disable")}>
                            Desactivar
                        </Button>
                    )}
                </div>
            </div>

            <Modal open={dialog !== null} onClose={close} title={TITLES[dialog]} dismissible={!codes && dialog !== "setup"}>
                {dialog === "setup" && (
                    <>
                        <TwoFactorSetup onDone={() => finish("Dos pasos activados")} />
                        <Button variant="ghost" onClick={close} className="mt-2 w-full">
                            Cerrar
                        </Button>
                    </>
                )}

                {dialog === "codes" &&
                    (codes ? (
                        <RecoveryCodes codes={codes} onDone={close} />
                    ) : (
                        <div className="space-y-4">
                            <p className="text-sm text-cool-steel-700">Los códigos anteriores dejarán de funcionar.</p>
                            <ConfirmPasswordForm
                                action={async () => {
                                    await regenerateRecoveryCodes();

                                    return getRecoveryCodes();
                                }}
                                onDone={setCodes}
                                submitLabel="Generar códigos"
                            />
                        </div>
                    ))}

                {(dialog === "disable" || dialog === "change") && (
                    <div className="space-y-4">
                        <p className="text-sm text-cool-steel-700">
                            {dialog === "change"
                                ? "Se quitará el teléfono actual y deberá configurar el nuevo enseguida para seguir usando la app."
                                : "Para entrar bastará con su contraseña."}
                        </p>
                        <ConfirmPasswordForm
                            action={disableTwoFactor}
                            onDone={() =>
                                finish(dialog === "change" ? "Configure su teléfono nuevo" : "Dos pasos desactivados")
                            }
                            submitLabel={dialog === "change" ? "Quitar teléfono actual" : "Desactivar"}
                            variant="danger"
                        />
                    </div>
                )}
            </Modal>
        </Card>
    );
}
