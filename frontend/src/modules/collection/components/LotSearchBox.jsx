import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Combobox from "@/components/ui/Combobox";
import useDebounce from "@/hooks/useDebounce";
import { collectionKeys, getCollectionLots } from "@/modules/collection/api";
import useCorrectionLink from "@/modules/collection/useCorrectionLink";

/** Busca un lote por código o cliente y abre su visita. */
export default function LotSearchBox() {
    const navigate = useNavigate();
    const { visitPath } = useCorrectionLink();
    const [query, setQuery] = useState("");
    const search = useDebounce(query.trim());
    const filters = { search };

    const { data, isFetching, isError } = useQuery({
        queryKey: collectionKeys.lots(filters),
        queryFn: () => getCollectionLots(filters),
        enabled: search !== "",
        placeholderData: keepPreviousData,
    });

    const lots = search === "" || query.trim() === "" ? [] : (data?.data ?? []);

    return (
        <div className="relative">
            <Search
                size={24}
                className="pointer-events-none absolute top-4 left-3 z-10 text-cool-steel-600"
                aria-hidden="true"
            />
            <Combobox
                aria-label="Buscar lote por código o cliente"
                placeholder="Código o cliente"
                value={null}
                onChange={(option) => option && navigate(visitPath(option.value))}
                query={query}
                onQueryChange={setQuery}
                options={lots.map(({ id, code, customer }) => ({
                    value: id,
                    label: code,
                    detail: customer ?? "Sin propietario",
                }))}
                loading={isFetching || query.trim() !== search}
                emptyMessage={isError ? "No se pudo buscar. Revise su conexión." : "Ningún lote coincide."}
                className="h-14! pl-12! text-lg!"
            />
        </div>
    );
}
