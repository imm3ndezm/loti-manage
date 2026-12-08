import { formatNumber } from "@/lib/format";

/** Suma una cuenta (pending, read, unread, total) de varias lotificaciones. */
export const countLots = (subdivisions, key) =>
    subdivisions.flatMap(({ blocks }) => blocks).reduce((total, block) => total + block[key], 0);

export const pendingText = (count) => (count === 1 ? "Falta 1 lote por leer" : `Faltan ${formatNumber(count)} lotes por leer`);

/** Contador de la ronda del mes. */
export default function ReadingProgress({ subdivisions }) {
    const pending = countLots(subdivisions, "pending");
    const unread = countLots(subdivisions, "unread");

    return (
        <div className="rounded-md border border-cool-steel-200 bg-white p-4">
            <p className="text-lg font-semibold">
                {pending === 0 ? "No faltan lotes por leer este mes" : `${pendingText(pending)} este mes`}
            </p>
            <p className="text-base text-cool-steel-700">
                {formatNumber(countLots(subdivisions, "read"))} leídos
                {unread > 0 && `, ${formatNumber(unread)} que no se pudieron leer`}
            </p>
        </div>
    );
}
