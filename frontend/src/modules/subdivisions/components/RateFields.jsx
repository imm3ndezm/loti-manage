import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import { maskDecimal } from "@/lib/masks";

const FIELDS = [
    { name: "price_per_m3", label: "Precio por m³ ($)", decimals: 4 },
    { name: "late_fee", label: "Recargo por atraso ($)", decimals: 2 },
    { name: "reconnection_fee", label: "Reconexión ($)", decimals: 2 },
];

/** Los tres montos de una tarifa. onChange recibe { campo: valor }. */
export default function RateFields({ values, onChange, errors }) {
    return (
        <div className="grid gap-4 sm:grid-cols-3 sm:items-end">
            {FIELDS.map(({ name, label, decimals }) => (
                <FormField key={name} label={label} error={errors[name]}>
                    <Input
                        required
                        inputMode="decimal"
                        autoComplete="off"
                        value={values[name]}
                        onChange={(event) => onChange({ [name]: maskDecimal(event.target.value, decimals) })}
                    />
                </FormField>
            ))}
        </div>
    );
}
