import { ChevronLeft, ChevronRight } from "lucide-react";
import Button from "@/components/ui/Button";

/** Recibe el "meta" de la paginación de Laravel. */
export default function Pagination({ meta, onPageChange }) {
    if (!meta || meta.last_page <= 1) return null;

    return (
        <nav aria-label="Páginas" className="flex items-center justify-between gap-2">
            <Button
                variant="secondary"
                icon={ChevronLeft}
                disabled={meta.current_page <= 1}
                onClick={() => onPageChange(meta.current_page - 1)}
            >
                Anterior
            </Button>
            <p className="text-sm text-cool-steel-600 tabular-nums">
                Página {meta.current_page} de {meta.last_page}
            </p>
            <Button
                variant="secondary"
                icon={ChevronRight}
                disabled={meta.current_page >= meta.last_page}
                onClick={() => onPageChange(meta.current_page + 1)}
            >
                Siguiente
            </Button>
        </nav>
    );
}
