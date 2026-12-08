import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react";
import { Check, ChevronDown } from "lucide-react";
import { controlStyles, floatingOption, floatingPanel } from "@/components/ui/controlStyles";
import { cn } from "@/lib/cn";

/** options: [{ value, label }] */
export default function Select({
    value,
    onChange,
    options,
    placeholder = "Elija una opción",
    invalid = false,
    disabled = false,
    className,
    ...props
}) {
    const selected = options.find((option) => option.value === value);

    return (
        <Listbox value={value} onChange={onChange} disabled={disabled}>
            <ListboxButton
                className={cn(controlStyles(invalid), "flex items-center justify-between gap-2 text-left", className)}
                {...props}
            >
                <span className={cn("truncate", !selected && "text-cool-steel-600")}>
                    {selected?.label ?? placeholder}
                </span>
                <ChevronDown size={16} className="shrink-0 text-cool-steel-600" aria-hidden="true" />
            </ListboxButton>
            <ListboxOptions
                transition
                anchor={{ to: "bottom start", gap: 4, padding: 8 }}
                className={cn(floatingPanel, "w-(--button-width)")}
            >
                {options.map((option) => (
                    <ListboxOption key={option.value} value={option.value} className={cn(floatingOption, "group")}>
                        <span className="flex-1">{option.label}</span>
                        <Check
                            size={16}
                            className="invisible text-pale-sky-700 group-data-selected:visible"
                            aria-hidden="true"
                        />
                    </ListboxOption>
                ))}
            </ListboxOptions>
        </Listbox>
    );
}
