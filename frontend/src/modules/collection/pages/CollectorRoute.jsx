import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CircleCheck } from "lucide-react";
import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import EmptyState from "@/components/ui/EmptyState";
import Pagination from "@/components/ui/Pagination";
import QueryStatus from "@/components/ui/QueryStatus";
import Select from "@/components/ui/Select";
import { collectionKeys, getCollectionLots, getRound } from "@/modules/collection/api";
import LotList from "@/modules/collection/components/LotList";
import ReadingProgress from "@/modules/collection/components/ReadingProgress";

const READING_FILTERS = [
    { value: "pending", label: "Por leer" },
    { value: "unread", label: "No se pudo leer" },
    { value: "read", label: "Leídos" },
];

const EMPTY_MESSAGES = {
    pending: "No quedan lotes por leer.",
    unread: "Ningún lote quedó sin poder leerse este mes.",
    read: "Todavía no hay lotes leídos este mes.",
};

/** Mi ruta: los lotes asignados al cobrador, en orden, empezando por los que faltan. */
export default function CollectorRoute() {
    const [params, setParams] = useSearchParams();
    const subdivision = params.get("subdivision") ?? "";
    const reading = EMPTY_MESSAGES[params.get("reading")] ? params.get("reading") : "pending";
    const filters = { subdivision_id: subdivision, reading, page: Number(params.get("page")) || 1 };

    const round = useQuery({ queryKey: collectionKeys.round, queryFn: getRound });
    const query = useQuery({
        queryKey: collectionKeys.lots(filters),
        queryFn: () => getCollectionLots(filters),
        placeholderData: keepPreviousData,
    });

    const change = (changes) => setParams({ subdivision, reading, ...changes }, { replace: true });
    const subdivisions = round.data ?? [];
    const selected = subdivisions.filter(({ id }) => subdivision === "" || String(id) === subdivision);
    const lots = query.data?.data;
    const lastPage = query.data?.meta.last_page;

    // Al leer el último lote de una página, esa página deja de existir.
    const isPastEnd = !query.isPlaceholderData && filters.page > lastPage;
    useEffect(() => {
        if (isPastEnd) setParams({ subdivision, reading, page: lastPage }, { replace: true });
    }, [isPastEnd, lastPage, reading, setParams, subdivision]);

    return (
        <div className="mx-auto max-w-xl space-y-4">
            {selected.length > 0 && <ReadingProgress subdivisions={selected} />}
            <div className="grid gap-2 sm:grid-cols-2">
                {subdivisions.length > 1 && (
                    <Select
                        aria-label="Filtrar por lotificación"
                        value={subdivision}
                        onChange={(value) => change({ subdivision: value })}
                        options={[
                            { value: "", label: "Todas las lotificaciones" },
                            ...subdivisions.map(({ id, name }) => ({ value: String(id), label: name })),
                        ]}
                    />
                )}
                <Select
                    aria-label="Filtrar por lectura"
                    value={reading}
                    onChange={(value) => change({ reading: value })}
                    options={READING_FILTERS}
                />
            </div>
            <QueryStatus query={query} loadingLabel="Cargando ruta" errorMessage="No se pudo cargar la ruta." />
            {lots?.length === 0 && !isPastEnd && <EmptyState icon={CircleCheck} message={EMPTY_MESSAGES[reading]} />}
            {lots?.length > 0 && (
                <>
                    <LotList lots={lots} />
                    <Pagination meta={query.data.meta} onPageChange={(page) => change({ page })} />
                </>
            )}
        </div>
    );
}
