import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, LandPlot } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import Alert from "@/components/ui/Alert";
import EmptyState from "@/components/ui/EmptyState";
import Pagination from "@/components/ui/Pagination";
import QueryStatus from "@/components/ui/QueryStatus";
import TextLink from "@/components/ui/TextLink";
import { collectionKeys, getCollectionLots, getRound } from "@/modules/collection/api";
import LotList, { rowStyles } from "@/modules/collection/components/LotList";
import LotSearchBox from "@/modules/collection/components/LotSearchBox";
import ReadingProgress, { countLots, pendingText } from "@/modules/collection/components/ReadingProgress";
import useCorrectionLink from "@/modules/collection/useCorrectionLink";

/** Fila para bajar un nivel: lotificación o manzana. */
function LevelRow({ to, title, pending }) {
    const { withCorrection } = useCorrectionLink();

    return (
        <li>
            <Link to={withCorrection(to)} className={rowStyles}>
                <span className="min-w-0 flex-1">
                    <span className="block font-semibold break-words">{title}</span>
                    <span className="block text-cool-steel-700">
                        {pending === 0 ? "Sin lotes por leer" : pendingText(pending)}
                    </span>
                </span>
                <ChevronRight size={20} className="shrink-0 text-cool-steel-600" aria-hidden="true" />
            </Link>
        </li>
    );
}

function BackLink({ to, children }) {
    const { withCorrection } = useCorrectionLink();

    return (
        <TextLink to={withCorrection(to)} className="inline-flex min-h-12 items-center gap-1 text-base">
            <ChevronLeft size={20} aria-hidden="true" />
            {children}
        </TextLink>
    );
}

function BlockLots({ subdivision, block }) {
    const [params, setParams] = useSearchParams();
    const filters = { subdivision_id: subdivision.id, block, page: Number(params.get("page")) || 1 };
    const query = useQuery({
        queryKey: collectionKeys.lots(filters),
        queryFn: () => getCollectionLots(filters),
        placeholderData: keepPreviousData,
    });

    return (
        <>
            <QueryStatus query={query} loadingLabel="Cargando lotes" errorMessage="No se pudieron cargar los lotes." />
            {query.data && (
                <>
                    <LotList lots={query.data.data} />
                    <Pagination
                        meta={query.data.meta}
                        onPageChange={(page) =>
                            setParams(
                                (current) => ({ ...Object.fromEntries(current), subdivision: subdivision.id, block, page }),
                                { replace: true },
                            )
                        }
                    />
                </>
            )}
        </>
    );
}

/** Buscar lote: por código o cliente, o paso a paso por lotificación, manzana y lote. */
export default function LotSearch() {
    // El nivel va en la dirección: "atrás" sube un nivel y la visita regresa a la misma lista.
    const [params] = useSearchParams();
    const { correction } = useCorrectionLink();
    const query = useQuery({ queryKey: collectionKeys.round, queryFn: getRound });

    const subdivisions = query.data;
    const subdivision = subdivisions?.find(({ id }) => String(id) === params.get("subdivision"));
    const block = subdivision?.blocks.find((item) => item.block === params.get("block"));

    return (
        <div className="mx-auto max-w-xl space-y-4">
            {correction && (
                <Alert>Busque el lote donde va el pago correcto. Se registrará con la fecha del pago anulado.</Alert>
            )}
            <LotSearchBox />
            <QueryStatus
                query={query}
                loadingLabel="Cargando lotificaciones"
                errorMessage="No se pudieron cargar las lotificaciones."
            />

            {subdivisions?.length === 0 && (
                <EmptyState icon={LandPlot} message="No tiene lotificaciones asignadas. Pídalas al administrador." />
            )}
            {subdivisions?.length > 0 && (
                <ReadingProgress subdivisions={subdivision ? [subdivision] : subdivisions} />
            )}

            {subdivisions?.length > 0 && !subdivision && (
                <ul aria-label="Lotificaciones" className="space-y-2">
                    {subdivisions.map((item) => (
                        <LevelRow
                            key={item.id}
                            to={`/collect?subdivision=${item.id}`}
                            title={item.name}
                            pending={countLots([item], "pending")}
                        />
                    ))}
                </ul>
            )}

            {subdivision && !block && (
                <>
                    <BackLink to="/collect">Lotificaciones</BackLink>
                    <h2 className="text-xl font-semibold">{subdivision.name}</h2>
                    <ul aria-label="Manzanas" className="space-y-2">
                        {subdivision.blocks.map((item) => (
                            <LevelRow
                                key={item.block}
                                to={`/collect?subdivision=${subdivision.id}&block=${item.block}`}
                                title={`Manzana ${item.block}`}
                                pending={item.pending}
                            />
                        ))}
                    </ul>
                </>
            )}

            {block && (
                <>
                    <BackLink to={`/collect?subdivision=${subdivision.id}`}>{subdivision.name}</BackLink>
                    <h2 className="text-xl font-semibold">Manzana {block.block}</h2>
                    <BlockLots key={block.block} subdivision={subdivision} block={block.block} />
                </>
            )}
        </div>
    );
}
