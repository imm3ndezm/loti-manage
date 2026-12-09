import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Banknote, Gauge, HandCoins, House } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import BillingChart from "@/components/charts/BillingChart";
import ConsumptionChart from "@/components/charts/ConsumptionChart";
import Card from "@/components/ui/Card";
import QueryStatus from "@/components/ui/QueryStatus";
import Select from "@/components/ui/Select";
import TextLink from "@/components/ui/TextLink";
import { formatMoney, formatMonth, formatNumber } from "@/lib/format";
import { collectionKeys, getRound } from "@/modules/collection/api";
import { getDashboard, reportKeys } from "@/modules/reports/api";
import { getSubdivisions, subdivisionKeys } from "@/modules/subdivisions/api";

const FIVE_MINUTES = 300_000;

function Stat({ icon: Icon, label, value, to }) {
    return (
        <Card className="flex items-start gap-3">
            <span className="rounded-md bg-pale-sky-100 p-2 text-pale-sky-700" aria-hidden="true">
                <Icon size={20} />
            </span>
            <div className="min-w-0">
                <p className="text-sm text-cool-steel-600">{label}</p>
                <p className="text-2xl font-semibold text-cool-steel-900 tabular-nums">{value}</p>
                {to && (
                    <TextLink to={to.path} className="text-sm">
                        {to.label}
                    </TextLink>
                )}
            </div>
        </Card>
    );
}

/** Avance de la ronda del mes por manzana: leídos, sin leer y pendientes. */
function MonthRound({ subdivision }) {
    const query = useQuery({ queryKey: collectionKeys.round, queryFn: getRound, refetchInterval: FIVE_MINUTES });

    if (!query.data) {
        return <QueryStatus query={query} loadingLabel="Cargando la ronda" errorMessage="No se pudo cargar la ronda." />;
    }

    const subdivisions = query.data.filter(({ id }) => !subdivision || String(id) === subdivision);

    return (
        <Card as="section" title="Ronda del mes" description="Lotes leídos y pendientes por manzana.">
            <div className="space-y-5">
                {subdivisions.map(({ id, name, blocks }) => (
                    <div key={id} className="space-y-2">
                        <h3 className="text-base font-semibold lg:text-sm">{name}</h3>
                        <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
                            {blocks.map((block) => {
                                const done = block.read + block.unread;
                                const goal = done + block.pending;
                                const percent = goal === 0 ? 100 : Math.round((done / goal) * 100);

                                return (
                                    <li key={block.block} className="space-y-1">
                                        <div className="flex justify-between gap-2 text-sm">
                                            <span className="font-medium">Manzana {block.block}</span>
                                            <span className="text-cool-steel-600 tabular-nums">
                                                {block.read} leídos
                                                {block.unread > 0 && `, ${block.unread} sin leer`}
                                                {block.pending > 0 && `, faltan ${block.pending}`}
                                            </span>
                                        </div>
                                        <div
                                            className="h-2 overflow-hidden rounded-full bg-cool-steel-100"
                                            role="progressbar"
                                            aria-label={`Manzana ${block.block} de ${name}`}
                                            aria-valuenow={percent}
                                            aria-valuemin={0}
                                            aria-valuemax={100}
                                        >
                                            <div
                                                className="h-full rounded-full bg-gradient-to-r from-pale-sky-500 to-pale-sky-700 transition-[width] duration-700"
                                                style={{ width: `${percent}%` }}
                                            />
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                ))}
            </div>
        </Card>
    );
}

/** Inicio de la oficina: cifras del mes, gráficas de los últimos 6 meses y la ronda. */
export default function Dashboard() {
    const [params, setParams] = useSearchParams();
    const subdivision = params.get("subdivision") ?? "";
    const subdivisions = useQuery({ queryKey: subdivisionKeys.list, queryFn: getSubdivisions });
    const query = useQuery({
        queryKey: reportKeys.dashboard(subdivision),
        queryFn: () => getDashboard(subdivision),
        placeholderData: keepPreviousData,
        refetchInterval: FIVE_MINUTES,
    });
    const data = query.data;

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-base text-cool-steel-700 lg:text-sm">
                    {data && `${formatMonth(data.month)}. Las gráficas muestran los últimos 6 meses.`}
                </p>
                <div className="w-full sm:w-72">
                    <Select
                        aria-label="Filtrar por lotificación"
                        value={subdivision}
                        onChange={(value) => setParams(value ? { subdivision: value } : {}, { replace: true })}
                        options={[
                            { value: "", label: "Todas las lotificaciones" },
                            ...(subdivisions.data ?? []).map(({ id, name }) => ({ value: String(id), label: name })),
                        ]}
                    />
                </div>
            </div>

            {!data ? (
                <QueryStatus query={query} loadingLabel="Cargando el panel" errorMessage="No se pudo cargar el panel." />
            ) : (
                <>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        <Stat icon={Banknote} label="Cobrado este mes" value={formatMoney(data.collected_month)} />
                        <Stat
                            icon={HandCoins}
                            label="Deuda total a hoy"
                            value={formatMoney(data.debt_total)}
                            to={{ path: "/reports?type=debt", label: "Ver lotes con deuda" }}
                        />
                        <Stat icon={House} label="Lotes con deuda" value={formatNumber(data.lots_with_debt)} />
                        <Stat
                            icon={Gauge}
                            label="Lecturas pendientes del mes"
                            value={formatNumber(data.pending_readings)}
                            to={{ path: "/collect", label: "Ir a la ronda" }}
                        />
                    </div>
                    <div className="grid gap-4 xl:grid-cols-2">
                        <BillingChart months={data.months} />
                        <ConsumptionChart months={data.months} />
                    </div>
                </>
            )}

            <MonthRound subdivision={subdivision} />
        </div>
    );
}
