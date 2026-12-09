import { useSearchParams } from "react-router-dom";

/**
 * Al registrar el pago correcto de una corrección, la búsqueda del lote conserva "?correction=" en cada enlace,
 * hasta llegar a la visita.
 */
export default function useCorrectionLink() {
    const [params] = useSearchParams();
    const correction = params.get("correction");

    const withCorrection = (path) => {
        if (!correction) return path;

        return `${path}${path.includes("?") ? "&" : "?"}correction=${correction}`;
    };

    return { correction, withCorrection, visitPath: (lotId) => withCorrection(`/collect/${lotId}`) };
}
