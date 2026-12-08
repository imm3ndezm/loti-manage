import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { LandPlot } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import LotDataBadge from "@/components/shared/LotDataBadge";
import EmptyState from "@/components/ui/EmptyState";
import Input from "@/components/ui/Input";
import Pagination from "@/components/ui/Pagination";
import QueryStatus from "@/components/ui/QueryStatus";
import Select from "@/components/ui/Select";
import Table from "@/components/ui/Table";
import TextLink from "@/components/ui/TextLink";
import useDebounce from "@/hooks/useDebounce";
import { getLots, lotKeys } from "@/modules/lots/api";
import { getSubdivisions, subdivisionKeys } from "@/modules/subdivisions/api";

const DATA_FILTERS = [
    { value: "", label: "Todos los lotes" },
    { value: "incomplete", label: "Sin completar" },
    { value: "complete", label: "Completos" },
];

const COLUMNS = [
    {
        key: "code",
        header: "Lote",
        primary: true,
        render: ({ id, code }) => (
            <TextLink to={`/lots/${id}`} className="tabular-nums">
                {code}
            </TextLink>
        ),
    },
    { key: "subdivision", header: "Lotificación", render: ({ subdivision }) => subdivision.name },
    { key: "owner", header: "Propietario", render: ({ owner }) => owner?.full_name ?? "—" },
    { key: "payer", header: "Responsable de pago", render: ({ payer, owner }) => (payer ?? owner)?.full_name ?? "—" },
    { key: "meter", header: "Medidor", render: ({ meter }) => meter?.serial_number ?? "—" },
    { key: "missing", header: "Datos", render: ({ missing }) => <LotDataBadge missing={missing} /> },
];

export default function LotsIndex() {
    // Los filtros van en la dirección: al volver desde la ficha de un lote se conservan.
    const [params, setParams] = useSearchParams();
    const [search, setSearch] = useState(params.get("search") ?? "");

    const subdivision = params.get("subdivision") ?? "";
    const data = params.get("data") ?? "";
    const filters = {
        search: useDebounce(search.trim()),
        subdivision_id: subdivision,
        data,
        page: Number(params.get("page")) || 1,
    };

    const query = useQuery({
        queryKey: lotKeys.list(filters),
        queryFn: () => getLots(filters),
        placeholderData: keepPreviousData,
    });
    const subdivisions = useQuery({ queryKey: subdivisionKeys.list, queryFn: getSubdivisions });

    const setParam = (name, value) =>
        setParams(
            (current) => {
                const next = new URLSearchParams(current);
                if (name !== "page") next.delete("page");
                if (value) next.set(name, value);
                else next.delete(name);

                return next;
            },
            { replace: true },
        );

    const subdivisionOptions = [
        { value: "", label: "Todas las lotificaciones" },
        ...(subdivisions.data ?? []).map(({ id, name }) => ({ value: String(id), label: name })),
    ];
    const lots = query.data?.data;

    return (
        <div className="space-y-4">
            <div className="flex flex-col gap-2 lg:flex-row">
                <Input
                    type="search"
                    aria-label="Buscar por código o cliente"
                    placeholder="Buscar por código o cliente"
                    value={search}
                    onChange={(event) => {
                        setSearch(event.target.value);
                        setParam("search", event.target.value.trim());
                    }}
                    className="lg:max-w-sm"
                />
                <div className="grid grid-cols-2 gap-2 lg:w-[28rem] lg:shrink-0">
                    <Select
                        aria-label="Filtrar por lotificación"
                        value={subdivision}
                        onChange={(value) => setParam("subdivision", value)}
                        options={subdivisionOptions}
                    />
                    <Select
                        aria-label="Filtrar por datos"
                        value={data}
                        onChange={(value) => setParam("data", value)}
                        options={DATA_FILTERS}
                    />
                </div>
            </div>

            <QueryStatus query={query} loadingLabel="Cargando lotes" errorMessage="No se pudieron cargar los lotes." />

            {lots?.length === 0 && (
                <EmptyState
                    icon={LandPlot}
                    message={
                        filters.search || subdivision || data
                            ? "Ningún lote coincide con la búsqueda."
                            : "Todavía no hay lotes. Se crean junto con su lotificación."
                    }
                />
            )}

            {lots?.length > 0 && (
                <>
                    <Table caption="Lotes" columns={COLUMNS} rows={lots} />
                    <Pagination meta={query.data.meta} onPageChange={(page) => setParam("page", String(page))} />
                </>
            )}
        </div>
    );
}
