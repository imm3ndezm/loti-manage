import { CloudOff } from "lucide-react";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Skeleton from "@/components/ui/Skeleton";

/** Carga y error de una consulta de TanStack Query. Con datos no muestra nada. */
export default function QueryStatus({ query, loadingLabel, errorMessage }) {
    if (query.data !== undefined) return null;

    if (query.isError) {
        const notFound = query.error?.response?.status === 404;

        return (
            <EmptyState
                icon={CloudOff}
                message={notFound ? "No se encontró lo que busca." : errorMessage}
                action={notFound ? undefined : <Button onClick={() => query.refetch()}>Reintentar</Button>}
            />
        );
    }

    return (
        <div className="space-y-2" role="status" aria-label={loadingLabel}>
            {[1, 2, 3].map((row) => (
                <Skeleton key={row} className="h-14" />
            ))}
        </div>
    );
}
