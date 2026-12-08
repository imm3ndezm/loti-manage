import { cn } from "@/lib/cn";

const TONES = {
    neutral: "border-cool-steel-200 bg-cool-steel-100 text-cool-steel-700",
    info: "border-air-force-blue-200 bg-air-force-blue-50 text-air-force-blue-800",
    success: "border-sea-green-200 bg-sea-green-50 text-sea-green-800",
    warning: "border-amber-200 bg-amber-50 text-amber-800",
    danger: "border-red-200 bg-red-50 text-red-800",
};

/** El color nunca va solo: siempre lleva texto, y un ícono cuando indica un estado. */
export default function Badge({ tone = "neutral", icon: Icon, children }) {
    return (
        <span
            className={cn(
                "inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
                TONES[tone],
            )}
        >
            {Icon && <Icon size={14} aria-hidden="true" />}
            {children}
        </span>
    );
}
