import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";

const VARIANTS = {
    primary: "bg-pale-sky-600 text-white hover:bg-pale-sky-700",
    secondary: "border border-cool-steel-300 bg-white text-cool-steel-800 hover:bg-cool-steel-50",
    pay: "bg-sea-green-800 text-white hover:bg-sea-green-900",
    danger: "bg-red-700 text-white hover:bg-red-800",
    ghost: "text-pale-sky-700 hover:bg-pale-sky-50",
};

// En celular siempre 48px de alto; "md" baja a 40px en computadora.
const SIZES = {
    md: "h-12 px-4 text-base lg:h-10 lg:text-sm",
    lg: "h-12 px-4 text-base",
};

export default function Button({
    variant = "primary",
    size = "md",
    type = "button",
    icon: Icon,
    loading = false,
    disabled = false,
    className,
    children,
    ...props
}) {
    return (
        <button
            type={type}
            disabled={disabled || loading}
            aria-busy={loading || undefined}
            className={cn(
                "inline-flex items-center justify-center gap-2 rounded-sm font-medium whitespace-nowrap transition-colors",
                "focus-visible:ring-2 focus-visible:ring-pale-sky-500 focus-visible:ring-offset-2 focus-visible:outline-none",
                "disabled:cursor-not-allowed disabled:opacity-50",
                VARIANTS[variant],
                SIZES[size],
                className,
            )}
            {...props}
        >
            {loading ? (
                <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
            ) : (
                Icon && <Icon size={16} aria-hidden="true" />
            )}
            {children}
        </button>
    );
}
