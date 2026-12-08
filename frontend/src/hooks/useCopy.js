import { useCallback } from "react";
import { toast } from "@/lib/toast";

/** Copia un texto y avisa. El navegador solo lo permite con HTTPS o en localhost. */
export default function useCopy() {
    return useCallback(async (text, message = "Copiado") => {
        try {
            await navigator.clipboard.writeText(text);
            toast.success(message);
        } catch {
            toast.error("No se pudo copiar", "Seleccione el texto y cópielo a mano.");
        }
    }, []);
}
