import { cn } from "@/lib/cn";

const TONES = {
    info: "border-air-force-blue-200 bg-air-force-blue-50 text-air-force-blue-800",
    warning: "border-amber-200 bg-amber-50 text-amber-800",
    danger: "border-red-200 bg-red-50 text-red-800",
};

/** Aviso dentro de la pantalla. Sin contenido no muestra nada. */
export default function Alert({ tone = "info", icon: Icon, children }) {
    if (!children) return null;

    return (
        <div
            role={tone === "danger" ? "alert" : undefined}
            className={cn("flex items-start gap-2 rounded-md border p-3 text-base lg:text-sm", TONES[tone])}
        >
            {Icon && <Icon size={20} className="mt-0.5 shrink-0" aria-hidden="true" />}
            <div className="min-w-0">{children}</div>
        </div>
    );
}
