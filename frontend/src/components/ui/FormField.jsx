import { cloneElement, useId } from "react";

/** Une etiqueta, control, ayuda y error. Recibe un solo control (Input, Select, Combobox). */
export default function FormField({ label, hint, error, children }) {
    const id = useId();
    const messageId = `${id}-message`;
    const message = error || hint;

    return (
        <div className="space-y-1.5">
            <label htmlFor={id} className="block text-sm font-medium text-cool-steel-900">
                {label}
            </label>
            {cloneElement(children, {
                id,
                invalid: Boolean(error),
                "aria-describedby": message ? messageId : undefined,
            })}
            {message && (
                <p
                    id={messageId}
                    role={error ? "alert" : undefined}
                    className={error ? "text-sm text-red-700" : "text-sm text-cool-steel-600"}
                >
                    {message}
                </p>
            )}
        </div>
    );
}
