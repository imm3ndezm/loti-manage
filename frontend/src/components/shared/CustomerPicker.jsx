import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import Combobox from "@/components/ui/Combobox";
import useDebounce from "@/hooks/useDebounce";
import { customerKeys, getCustomers } from "@/modules/customers/api";

const toOption = (customer) => customer && { value: customer.id, label: customer.full_name, customer };

/** Busca un cliente por nombre, documento o teléfono. value y onChange usan el cliente completo. */
export default function CustomerPicker({ value, onChange, ...props }) {
    const [query, setQuery] = useState("");
    const search = useDebounce(query.trim());
    const filters = { search, page: 1 };

    const { data, isFetching } = useQuery({
        queryKey: customerKeys.list(filters),
        queryFn: () => getCustomers(filters),
        enabled: search !== "",
        placeholderData: keepPreviousData,
    });

    const options = search === "" || query.trim() === "" ? [] : (data?.data ?? []);

    return (
        <Combobox
            value={toOption(value) ?? null}
            onChange={(option) => onChange(option?.customer ?? null)}
            query={query}
            onQueryChange={setQuery}
            options={options.map((customer) => ({
                ...toOption(customer),
                detail: `${customer.document_number} · ${customer.phone}`,
            }))}
            loading={isFetching || query.trim() !== search}
            emptyMessage="Ningún cliente coincide."
            placeholder="Nombre, documento o teléfono"
            {...props}
        />
    );
}
