import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ImageUp, Trash2 } from "lucide-react";
import { useRef } from "react";
import Logo from "@/components/layout/Logo";
import Button from "@/components/ui/Button";
import { errorMessage, isValidationError } from "@/lib/errors";
import { toast } from "@/lib/toast";
import { COMPANY_KEY } from "@/modules/company/api";
import { deleteLogo, SETTINGS_KEY, uploadLogo } from "@/modules/settings/api";

export default function LogoForm({ settings }) {
    const queryClient = useQueryClient();
    const input = useRef(null);

    const mutation = useMutation({
        mutationFn: (file) => (file ? uploadLogo(file) : deleteLogo()),
        onSuccess: (saved, file) => {
            queryClient.setQueryData(SETTINGS_KEY, saved);
            queryClient.invalidateQueries({ queryKey: COMPANY_KEY });
            toast.success(file ? "Logo guardado" : "Logo quitado");
        },
    });

    const choose = (event) => {
        const [file] = event.target.files;
        // Permite elegir otra vez el mismo archivo después de un error.
        event.target.value = "";
        if (file) mutation.mutate(file);
    };

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-4">
                <Logo key={settings.logo_url} src={settings.logo_url} name={settings.company_name} size="lg" />
                <div className="flex flex-wrap gap-2">
                    <input
                        ref={input}
                        type="file"
                        accept="image/png,image/jpeg"
                        aria-label="Archivo del logo"
                        className="sr-only"
                        tabIndex={-1}
                        onChange={choose}
                    />
                    <Button
                        variant="secondary"
                        icon={ImageUp}
                        loading={mutation.isPending}
                        onClick={() => input.current.click()}
                    >
                        {settings.logo_url ? "Cambiar logo" : "Subir logo"}
                    </Button>
                    {settings.logo_url && (
                        <Button
                            variant="secondary"
                            icon={Trash2}
                            disabled={mutation.isPending}
                            onClick={() => mutation.mutate(null)}
                        >
                            Quitar logo
                        </Button>
                    )}
                </div>
            </div>
            {isValidationError(mutation.error) ? (
                <p role="alert" className="text-sm text-red-700">
                    {errorMessage(mutation.error)}
                </p>
            ) : (
                <p className="text-sm text-cool-steel-600">PNG o JPG, máximo 1 MB. Se muestra en el login y en el menú.</p>
            )}
        </div>
    );
}
