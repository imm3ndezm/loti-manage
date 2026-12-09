import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { LotBadges } from "@/modules/collection/components/StatusBadges";
import useCorrectionLink from "@/modules/collection/useCorrectionLink";

export const rowStyles =
    "flex min-h-14 w-full items-center gap-3 rounded-md border border-cool-steel-200 bg-white px-4 py-3 text-base " +
    "hover:bg-cool-steel-50 focus-visible:ring-2 focus-visible:ring-pale-sky-500 focus-visible:outline-none";

/** Lotes para tocar y abrir su visita. */
export default function LotList({ lots }) {
    const { visitPath } = useCorrectionLink();

    return (
        <ul aria-label="Lotes" className="space-y-2">
            {lots.map((lot) => (
                <li key={lot.id}>
                    <Link to={visitPath(lot.id)} className={rowStyles}>
                        <div className="min-w-0 flex-1 space-y-1">
                            <p className="font-semibold break-words tabular-nums">{lot.code}</p>
                            <p className="break-words text-cool-steel-700">{lot.customer ?? "Sin propietario"}</p>
                            <LotBadges lot={lot} />
                        </div>
                        <ChevronRight size={20} className="shrink-0 text-cool-steel-600" aria-hidden="true" />
                    </Link>
                </li>
            ))}
        </ul>
    );
}
