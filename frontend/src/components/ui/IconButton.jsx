import { cn } from "@/lib/cn";

/** Botón de solo ícono. "label" es obligatorio: es lo que lee un lector de pantalla. */
export default function IconButton({ icon: Icon, label, className, type = "button", ...props }) {
    return (
        <button
            type={type}
            aria-label={label}
            title={label}
            className={cn(
                "inline-flex size-12 shrink-0 items-center justify-center rounded-sm text-cool-steel-600 transition-colors lg:size-10",
                "hover:bg-cool-steel-100 hover:text-cool-steel-900",
                "focus-visible:ring-2 focus-visible:ring-pale-sky-500 focus-visible:outline-none",
                "disabled:cursor-not-allowed disabled:opacity-50",
                className,
            )}
            {...props}
        >
            <Icon size={18} aria-hidden="true" />
        </button>
    );
}
