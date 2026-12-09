import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import Card from "@/components/ui/Card";
import Pagination from "@/components/ui/Pagination";
import QueryStatus from "@/components/ui/QueryStatus";
import { getMyCorrections, paymentKeys } from "@/modules/payments/api";
import { CorrectionCard } from "@/modules/payments/pages/CorrectionsIndex";

/** Correcciones que pidió el usuario y en qué quedaron. */
export default function MyCorrections() {
    const [page, setPage] = useState(1);
    const query = useQuery({
        queryKey: paymentKeys.myCorrections(page),
        queryFn: () => getMyCorrections(page),
        placeholderData: keepPreviousData,
    });

    return (
        <Card as="section" title="Mis correcciones">
            {!query.data ? (
                <QueryStatus query={query} loadingLabel="Cargando correcciones" errorMessage="No se pudieron cargar las correcciones." />
            ) : query.data.data.length === 0 ? (
                <p className="text-base text-cool-steel-700 lg:text-sm">
                    No ha pedido correcciones. Si un pago quedó mal, pídala desde Cobros de hoy.
                </p>
            ) : (
                <div className="space-y-3">
                    <ul aria-label="Mis correcciones" className="space-y-3">
                        {query.data.data.map((correction) => (
                            <li key={correction.id}>
                                <CorrectionCard correction={correction} />
                            </li>
                        ))}
                    </ul>
                    <Pagination meta={query.data.meta} onPageChange={setPage} />
                </div>
            )}
        </Card>
    );
}
