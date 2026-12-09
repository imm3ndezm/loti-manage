import { useQuery } from "@tanstack/react-query";
import NoteDialog from "@/components/shared/NoteDialog";
import Alert from "@/components/ui/Alert";
import QueryStatus from "@/components/ui/QueryStatus";
import { errorMessage } from "@/lib/errors";
import { formatMoney, formatMonth, formatNumber } from "@/lib/format";
import { alertKeys, getEstimate } from "@/modules/alerts/api";

function Preview({ alert }) {
    const query = useQuery({ queryKey: alertKeys.estimate(alert.id), queryFn: () => getEstimate(alert.id), retry: false });
    const estimate = query.data;

    if (query.isError) {
        return <Alert tone="warning">{errorMessage(query.error)}</Alert>;
    }
    if (!estimate) {
        return <QueryStatus query={query} loadingLabel="Calculando el estimado" errorMessage="" />;
    }

    return (
        <>
            <p>
                Se cobrará {formatMonth(estimate.period).toLowerCase()} con el promedio de{" "}
                {estimate.months === 1 ? "el último mes" : `los últimos ${estimate.months} meses`} con lectura real:
            </p>
            <p className="text-2xl font-semibold text-cool-steel-900 tabular-nums">
                {formatNumber(estimate.consumption)} m³ · {formatMoney(estimate.amount)}
            </p>
            <p>Con la siguiente lectura real se descuentan estos m³. Si sobran, se descuentan de los meses siguientes.</p>
        </>
    );
}

/** Lectura urgente: el supervisor ve el cobro estimado antes de autorizarlo. */
export default function EstimateDialog({ alert, onClose, onConfirm, loading, error }) {
    return (
        <NoteDialog
            open={alert !== null}
            onClose={onClose}
            title={alert && `Cobro estimado de ${alert.lot.code}`}
            description={alert && <Preview alert={alert} />}
            error={error}
            confirmLabel="Autorizar cobro estimado"
            loading={loading}
            onConfirm={onConfirm}
        />
    );
}
