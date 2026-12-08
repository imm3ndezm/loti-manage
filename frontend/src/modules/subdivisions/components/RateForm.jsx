import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import ModalActions from "@/components/ui/ModalActions";
import Select from "@/components/ui/Select";
import { fieldErrors } from "@/lib/errors";
import { formatMonth, upcomingMonths } from "@/lib/format";
import { setRate, subdivisionKeys } from "@/modules/subdivisions/api";
import RateFields from "@/modules/subdivisions/components/RateFields";

const amountsOf = (rate) => ({
    price_per_m3: rate?.price_per_m3 ?? "",
    late_fee: rate?.late_fee ?? "",
    reconnection_fee: rate?.reconnection_fee ?? "5.00",
});

/** Tarifa nueva desde un mes. Si ese mes ya tiene una, la reemplaza. */
export default function RateForm({ subdivision, onSaved, onCancel }) {
    const queryClient = useQueryClient();
    const months = upcomingMonths(13);
    const rateOf = (month) => subdivision.rates.find((rate) => rate.month === month);

    // Lo normal es programar el cambio para el mes siguiente.
    const [month, setMonth] = useState(months[1]);
    const [amounts, setAmounts] = useState(() => amountsOf(rateOf(months[1]) ?? subdivision.current_rate));

    const mutation = useMutation({
        mutationFn: () => setRate({ id: subdivision.id, month, ...amounts }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: subdivisionKeys.all });
            onSaved();
        },
    });
    const errors = fieldErrors(mutation.error);

    const chooseMonth = (value) => {
        setMonth(value);
        // Al corregir una tarifa ya programada se parte de sus valores.
        if (rateOf(value)) setAmounts(amountsOf(rateOf(value)));
    };

    const submit = (event) => {
        event.preventDefault();
        mutation.mutate();
    };

    return (
        <form onSubmit={submit} noValidate className="space-y-4">
            <FormField
                label="Aplica desde"
                hint={
                    rateOf(month)
                        ? "Ese mes ya tiene una tarifa: se reemplazará. Los cobros ya creados no cambian."
                        : "Los meses anteriores y los cobros ya creados no cambian."
                }
                error={errors.month}
            >
                <Select
                    value={month}
                    onChange={chooseMonth}
                    options={months.map((value) => ({ value, label: formatMonth(value) }))}
                />
            </FormField>
            <RateFields
                values={amounts}
                onChange={(changes) => setAmounts((current) => ({ ...current, ...changes }))}
                errors={errors}
            />
            <ModalActions>
                <Button variant="secondary" onClick={onCancel} disabled={mutation.isPending}>
                    Cancelar
                </Button>
                <Button type="submit" loading={mutation.isPending}>
                    Guardar tarifa
                </Button>
            </ModalActions>
        </form>
    );
}
