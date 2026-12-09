import { useId } from "react";
import { cn } from "@/lib/cn";

/** Una sola opción, con todas a la vista. options: [{ value, label, icon }] */
export default function RadioList({ label, options, value, onChange, error, className }) {
    const name = useId();

    return (
        <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium text-cool-steel-900">{label}</legend>
            <div className={cn("grid gap-2", className)}>
                {options.map(({ value: option, label: text, icon: Icon }) => (
                    <label
                        key={option}
                        className={cn(
                            "flex min-h-12 cursor-pointer items-center gap-3 rounded-sm border bg-white px-3 text-base",
                            "has-checked:border-pale-sky-600 has-checked:bg-pale-sky-50",
                            error ? "border-red-600" : "border-cool-steel-300",
                        )}
                    >
                        <input
                            type="radio"
                            name={name}
                            checked={value === option}
                            onChange={() => onChange(option)}
                            className="size-5 shrink-0 accent-pale-sky-600"
                        />
                        {text}
                        {Icon && <Icon size={20} className="ml-auto text-cool-steel-600" aria-hidden="true" />}
                    </label>
                ))}
            </div>
            {error && (
                <p role="alert" className="text-sm text-red-700">
                    {error}
                </p>
            )}
        </fieldset>
    );
}
