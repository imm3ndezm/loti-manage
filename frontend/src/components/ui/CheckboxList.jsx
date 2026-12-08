/** Varias opciones a la vez. options: [{ value, label }]; value: lista de los elegidos. */
export default function CheckboxList({ label, hint, error, options, value, onChange, emptyMessage }) {
    const toggle = (option) =>
        onChange(value.includes(option) ? value.filter((item) => item !== option) : [...value, option]);

    return (
        <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium text-cool-steel-900">{label}</legend>
            {options.length === 0 ? (
                <p className="text-sm text-cool-steel-600">{emptyMessage}</p>
            ) : (
                <div className="max-h-56 overflow-y-auto rounded-sm border border-cool-steel-300 p-1">
                    {options.map((option) => (
                        <label
                            key={option.value}
                            className="flex min-h-12 cursor-pointer items-center gap-3 rounded-sm px-2 text-base hover:bg-cool-steel-50 lg:min-h-9 lg:text-sm"
                        >
                            <input
                                type="checkbox"
                                checked={value.includes(option.value)}
                                onChange={() => toggle(option.value)}
                                className="size-5 accent-pale-sky-600 lg:size-4"
                            />
                            {option.label}
                        </label>
                    ))}
                </div>
            )}
            {(error || hint) && (
                <p role={error ? "alert" : undefined} className={error ? "text-sm text-red-700" : "text-sm text-cool-steel-600"}>
                    {error || hint}
                </p>
            )}
        </fieldset>
    );
}
