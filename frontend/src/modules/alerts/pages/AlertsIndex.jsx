import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, Calculator, Check, Gauge } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import NoteDialog from "@/components/shared/NoteDialog";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import DetailList from "@/components/ui/DetailList";
import EmptyState from "@/components/ui/EmptyState";
import Pagination from "@/components/ui/Pagination";
import QueryStatus from "@/components/ui/QueryStatus";
import Segmented from "@/components/ui/Segmented";
import Table from "@/components/ui/Table";
import TextLink from "@/components/ui/TextLink";
import { fieldErrors } from "@/lib/errors";
import { formatMoney, formatMonth, formatNumber } from "@/lib/format";
import { toast } from "@/lib/toast";
import { alertKeys, getAlerts, getCutOffLots, resolveAlert } from "@/modules/alerts/api";
import EstimateDialog from "@/modules/alerts/components/EstimateDialog";
import { collectionKeys } from "@/modules/collection/api";
import { unreadReasonLabel } from "@/modules/collection/constants";

const TABS = [
    { value: "urgent_reading", label: "Lectura urgente" },
    { value: "unread_meter", label: "Sin leer" },
    { value: "reading_note", label: "Lectura con nota" },
    { value: "cut_off", label: "Para corte" },
];

const TYPE_BADGES = {
    urgent_reading: { tone: "danger", label: "Lectura urgente" },
    unread_meter: { tone: "warning", label: "Medidor sin leer" },
    reading_note: { tone: "info", label: "Lectura con nota" },
};

const CUT_OFF_COLUMNS = [
    {
        key: "code",
        header: "Lote",
        primary: true,
        render: ({ id, code }) => (
            <TextLink to={`/lots/${id}`} className="whitespace-nowrap tabular-nums">
                {code}
            </TextLink>
        ),
    },
    { key: "customer", header: "Cliente", render: ({ customer }) => customer ?? "—" },
    { key: "subdivision", header: "Lotificación" },
    { key: "overdue_count", header: "Meses vencidos", align: "right" },
    { key: "oldest_period", header: "Debe desde", render: ({ oldest_period }) => formatMonth(oldest_period) },
    { key: "debt", header: "Deuda", align: "right", render: ({ debt }) => <strong>{formatMoney(debt)}</strong> },
];

function AlertCard({ alert, onEstimate, onReview }) {
    const { lot, reading } = alert;
    const badge = TYPE_BADGES[alert.type];
    const isNote = alert.type === "reading_note";

    return (
        <Card as="article" className="h-full space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <TextLink to={`/lots/${lot.id}`} className="text-lg font-semibold tabular-nums">
                    {lot.code}
                </TextLink>
                <Badge tone={badge.tone} icon={BellRing}>
                    {badge.label}
                </Badge>
            </div>
            <DetailList
                items={[
                    ["Cliente", lot.customer ?? "—"],
                    ["Lotificación", lot.subdivision],
                    ...(isNote
                        ? [
                              ["Mes", formatMonth(reading.period)],
                              ["Lectura", `${formatNumber(reading.value)} m³ (la anterior era ${formatNumber(reading.previous_value)})`],
                              ["Nota del cobrador", reading.note],
                          ]
                        : [
                              ["Sin leer desde", formatMonth(reading.period)],
                              ["Motivo", [unreadReasonLabel(reading.unread_reason), reading.note].filter(Boolean).join(": ")],
                          ]),
                    ["Registró", reading.recorded_by],
                ]}
            />
            <div className="flex flex-col gap-2 sm:flex-row">
                {!isNote && (
                    <TextLink
                        to={`/collect/${lot.id}`}
                        className="inline-flex min-h-12 items-center gap-1 px-1 text-base lg:min-h-10 lg:text-sm"
                    >
                        <Gauge size={16} aria-hidden="true" />
                        Ir a leer
                    </TextLink>
                )}
                {alert.type === "urgent_reading" && (
                    <Button icon={Calculator} onClick={() => onEstimate(alert)}>
                        Cobrar estimado
                    </Button>
                )}
                {isNote && (
                    <Button icon={Check} onClick={() => onReview(alert)}>
                        Marcar como revisada
                    </Button>
                )}
            </div>
        </Card>
    );
}

function CutOffList({ page, onPageChange }) {
    const query = useQuery({
        queryKey: alertKeys.cutOff(page),
        queryFn: () => getCutOffLots(page),
        placeholderData: keepPreviousData,
        refetchInterval: 120_000,
    });

    if (!query.data) {
        return <QueryStatus query={query} loadingLabel="Cargando lotes" errorMessage="No se pudieron cargar los lotes." />;
    }

    const { data: lots, meta } = query.data;

    if (lots.length === 0) {
        return <EmptyState icon={BellRing} message="No hay lotes para corte." />;
    }

    return (
        <div className="space-y-3">
            <p className="text-base text-cool-steel-700 lg:text-sm">
                Lotes con {meta.required} o más cobros vencidos. El corte se registra en la ficha de cada lote.
            </p>
            <Table caption="Lotes para corte" columns={CUT_OFF_COLUMNS} rows={lots} />
            <Pagination meta={meta} onPageChange={onPageChange} />
        </div>
    );
}

/** Lo que la oficina debe revisar: lecturas urgentes, medidores sin leer, lecturas con nota y lotes para corte. */
export default function AlertsIndex() {
    const queryClient = useQueryClient();
    const [params, setParams] = useSearchParams();
    const [estimating, setEstimating] = useState(null);
    const [reviewing, setReviewing] = useState(null);
    const type = params.get("type") ?? "urgent_reading";
    const page = Number(params.get("page")) || 1;
    const isCutOff = type === "cut_off";

    const query = useQuery({
        queryKey: alertKeys.list({ type, page: isCutOff ? 1 : page }),
        queryFn: () => getAlerts({ type: isCutOff ? "" : type, page: isCutOff ? 1 : page }),
        placeholderData: keepPreviousData,
        refetchInterval: 120_000,
    });

    const resolve = useMutation({
        mutationFn: (values) => resolveAlert(values),
        meta: { toastValidation: true },
        onSuccess: (_result, { action }) => {
            queryClient.invalidateQueries({ queryKey: alertKeys.all });
            queryClient.invalidateQueries({ queryKey: collectionKeys.all });
            toast.success(action === "estimate" ? "Cobro estimado creado" : "Lectura revisada");
            setEstimating(null);
            setReviewing(null);
        },
    });
    const closeDialogs = () => {
        resolve.reset();
        setEstimating(null);
        setReviewing(null);
    };

    const counts = query.data?.meta.counts;
    const alerts = query.data?.data;
    const goTo = (next) => setParams({ type, page: next }, { replace: true });

    return (
        <div className="space-y-4">
            <Segmented
                label="Tipo de alerta"
                options={TABS.map((tab) => ({ ...tab, count: counts?.[tab.value] }))}
                value={type}
                onChange={(value) => setParams({ type: value }, { replace: true })}
            />
            {counts?.pending_verification > 0 && (
                <p className="text-base lg:text-sm">
                    Además hay {counts.pending_verification === 1 ? "1 transferencia" : `${counts.pending_verification} transferencias`}{" "}
                    por verificar. <TextLink to="/payments/verify">Verificarlas</TextLink>
                </p>
            )}

            {isCutOff ? (
                <CutOffList page={page} onPageChange={goTo} />
            ) : (
                <>
                    <QueryStatus query={query} loadingLabel="Cargando alertas" errorMessage="No se pudieron cargar las alertas." />
                    {alerts?.length === 0 && <EmptyState icon={BellRing} message="No hay alertas de este tipo." />}
                    {alerts?.length > 0 && (
                        <>
                            <ul aria-label="Alertas" className="grid gap-3 lg:grid-cols-2">
                                {alerts.map((alert) => (
                                    <li key={alert.id}>
                                        <AlertCard alert={alert} onEstimate={setEstimating} onReview={setReviewing} />
                                    </li>
                                ))}
                            </ul>
                            <Pagination meta={query.data.meta} onPageChange={goTo} />
                        </>
                    )}
                </>
            )}

            <EstimateDialog
                alert={estimating}
                onClose={closeDialogs}
                loading={resolve.isPending}
                error={fieldErrors(resolve.error).note}
                onConfirm={(note) => resolve.mutate({ id: estimating.id, action: "estimate", note })}
            />
            <NoteDialog
                open={reviewing !== null}
                onClose={closeDialogs}
                title={reviewing && `Revisar lectura de ${reviewing.lot.code}`}
                description={
                    reviewing && (
                        <p>
                            La lectura queda como está y la alerta se cierra. Si el número está mal, corríjalo en la
                            ficha del lote.
                        </p>
                    )
                }
                error={fieldErrors(resolve.error).note}
                confirmLabel="Marcar como revisada"
                loading={resolve.isPending}
                onConfirm={(note) => resolve.mutate({ id: reviewing.id, action: "review", note })}
            />
        </div>
    );
}
