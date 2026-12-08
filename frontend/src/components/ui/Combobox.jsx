import {
    ComboboxInput,
    ComboboxOption,
    ComboboxOptions,
    Combobox as HeadlessCombobox,
} from "@headlessui/react";
import { controlStyles, floatingOption, floatingPanel } from "@/components/ui/controlStyles";
import { cn } from "@/lib/cn";

/**
 * Buscador con resultados mientras se escribe. Quien lo usa filtra u obtiene las opciones.
 *
 * options: [{ value, label, detail }]. "detail" es una segunda línea opcional.
 */
export default function Combobox({
    value,
    onChange,
    query,
    onQueryChange,
    options,
    loading = false,
    emptyMessage = "Sin resultados",
    invalid = false,
    disabled = false,
    className,
    ...props
}) {
    return (
        <HeadlessCombobox
            value={value}
            onChange={onChange}
            onClose={() => onQueryChange("")}
            disabled={disabled}
            by={(a, b) => a?.value === b?.value}
        >
            <ComboboxInput
                className={cn(controlStyles(invalid), className)}
                displayValue={(option) => option?.label ?? ""}
                onChange={(event) => onQueryChange(event.target.value)}
                autoComplete="off"
                {...props}
            />
            <ComboboxOptions
                transition
                anchor={{ to: "bottom start", gap: 4, padding: 8 }}
                className={cn(floatingPanel, "w-(--input-width)")}
            >
                {options.map((option) => (
                    <ComboboxOption key={option.value} value={option} className={floatingOption}>
                        <span className="min-w-0">
                            {option.label}
                            {option.detail && (
                                <span className="block text-sm text-cool-steel-600 lg:text-xs">{option.detail}</span>
                            )}
                        </span>
                    </ComboboxOption>
                ))}
                {options.length === 0 && query !== "" && (
                    <p className="px-3 py-2 text-sm text-cool-steel-600">{loading ? "Buscando…" : emptyMessage}</p>
                )}
            </ComboboxOptions>
        </HeadlessCombobox>
    );
}
