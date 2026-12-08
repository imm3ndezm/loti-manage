import { WifiOff } from "lucide-react";
import useOnline from "@/hooks/useOnline";

export default function OfflineBanner() {
    if (useOnline()) return null;

    return (
        <div
            role="alert"
            className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800"
        >
            <WifiOff size={18} className="shrink-0" aria-hidden="true" />
            Sin conexión. No se guardará nada hasta que vuelva la señal.
        </div>
    );
}
