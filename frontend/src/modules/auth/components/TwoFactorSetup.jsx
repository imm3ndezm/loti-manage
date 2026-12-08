import { useMutation } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { useState } from "react";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import IconButton from "@/components/ui/IconButton";
import Input from "@/components/ui/Input";
import useCopy from "@/hooks/useCopy";
import { fieldErrors } from "@/lib/errors";
import { confirmTwoFactorSetup, getRecoveryCodes, startTwoFactorSetup } from "@/modules/auth/api";
import ConfirmPasswordForm from "@/modules/auth/components/ConfirmPasswordForm";
import RecoveryCodes from "@/modules/auth/components/RecoveryCodes";

/**
 * Configura los dos pasos: contraseña, código QR, código de la app y códigos de recuperación.
 *
 * onEnabled avisa apenas quedan activos; onDone, cuando la persona dice que guardó sus códigos.
 */
export default function TwoFactorSetup({ onEnabled, onDone }) {
    const [setup, setSetup] = useState(null);
    const [code, setCode] = useState("");
    const copy = useCopy();

    const confirm = useMutation({
        mutationFn: async () => {
            await confirmTwoFactorSetup(code.replace(/\s/g, ""));
            onEnabled?.();

            return getRecoveryCodes();
        },
    });

    if (confirm.data) return <RecoveryCodes codes={confirm.data} onDone={onDone} />;

    if (!setup) return <ConfirmPasswordForm action={startTwoFactorSetup} onDone={setSetup} />;

    const submit = (event) => {
        event.preventDefault();
        confirm.mutate();
    };

    return (
        <form onSubmit={submit} noValidate className="space-y-4">
            <p className="text-base text-cool-steel-700 lg:text-sm">
                Escanee este código con una app autenticadora, como Google Authenticator o Microsoft Authenticator.
            </p>
            {/* Como imagen y no como HTML: así un SVG nunca puede ejecutar scripts. */}
            <img
                src={`data:image/svg+xml,${encodeURIComponent(setup.qrSvg)}`}
                alt="Código QR para la app autenticadora"
                className="mx-auto size-48"
            />
            <div>
                <p className="text-sm text-cool-steel-600">¿No puede escanearlo? Escriba esta clave en la app:</p>
                <div className="flex items-center justify-between gap-2">
                    <code className="font-mono text-sm break-all">{setup.secretKey}</code>
                    <IconButton
                        icon={Copy}
                        label="Copiar clave"
                        onClick={() => copy(setup.secretKey, "Clave copiada")}
                    />
                </div>
            </div>
            <FormField label="Código de 6 dígitos" error={fieldErrors(confirm.error).code}>
                <Input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                />
            </FormField>
            <Button type="submit" loading={confirm.isPending} className="w-full">
                Activar
            </Button>
        </form>
    );
}
