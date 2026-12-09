import { cn } from "@/lib/cn";

/**
 * Pestañas para filtrar una lista: una sola elegida. options: [{ value, label, count }]
 * El conteo va dentro del nombre del botón, para que el lector de pantalla lo diga.
 */
export default function Segmented({ label, options, value, onChange }) {
    return (
        <div role="group" aria-label={label} className="flex gap-1 overflow-x-auto rounded-md bg-cool-steel-100 p-1 [scrollbar-width:none]">
            {options.map((option) => {
                const selected = option.value === value;

                return (
                    <button
                        key={option.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => onChange(option.value)}
                        className={cn(
                            "flex h-12 shrink-0 items-center gap-2 rounded-sm px-3 text-base whitespace-nowrap lg:h-9 lg:text-sm",
                            "focus-visible:ring-2 focus-visible:ring-pale-sky-500 focus-visible:outline-none",
                            selected ? "bg-white font-semibold text-cool-steel-900 shadow-sm" : "text-cool-steel-700 hover:bg-white/60",
                        )}
                    >
                        {option.label}
                        {option.count !== undefined && " "}
                        {option.count !== undefined && (
                            <span
                                className={cn(
                                    "rounded-sm px-1.5 text-sm tabular-nums lg:text-xs",
                                    option.count > 0 ? "bg-pale-sky-100 text-pale-sky-800" : "bg-cool-steel-200 text-cool-steel-700",
                                )}
                            >
                                {option.count}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}
