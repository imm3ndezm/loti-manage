import { Ban, Calculator, CircleCheck, CircleOff, Clock, EyeOff, Gauge, Hourglass, TriangleAlert } from "lucide-react";
import LotDataBadge from "@/components/shared/LotDataBadge";
import Badge from "@/components/ui/Badge";

const CHARGE = {
    paid: { tone: "success", icon: CircleCheck, label: "Pagado" },
    pending: { tone: "neutral", icon: Clock, label: "Pendiente" },
    pending_verification: { tone: "info", icon: Hourglass, label: "Por verificar" },
    overdue: { tone: "warning", icon: TriangleAlert, label: "Atrasado con recargo" },
};

const SERVICE = {
    cut_off: { tone: "danger", icon: Ban, label: "Cortado" },
    no_service: { tone: "neutral", icon: CircleOff, label: "Sin servicio" },
};

const READING = {
    read: { tone: "success", icon: CircleCheck, label: "Leído" },
    unread: { tone: "warning", icon: EyeOff, label: "No se pudo leer" },
    estimated: { tone: "info", icon: Calculator, label: "Cobro estimado" },
    pending: { tone: "neutral", icon: Gauge, label: "Por leer" },
};

const StatusBadge = ({ status: { tone, icon, label } }) => (
    <Badge tone={tone} icon={icon}>
        {label}
    </Badge>
);

export const ChargeBadge = ({ status }) => <StatusBadge status={CHARGE[status]} />;

export const ServiceBadge = ({ status }) => (SERVICE[status] ? <StatusBadge status={SERVICE[status]} /> : null);

export const ReadingBadge = ({ status }) => <StatusBadge status={READING[status ?? "pending"]} />;

/** Lectura del mes y deuda de un lote en las listas. */
export function LotBadges({ lot }) {
    const overdue = lot.overdue_count;

    return (
        <div className="flex flex-wrap gap-1">
            {SERVICE[lot.service_status] ? (
                <ServiceBadge status={lot.service_status} />
            ) : lot.missing.length > 0 ? (
                <LotDataBadge missing={lot.missing} />
            ) : (
                <ReadingBadge status={lot.reading_status} />
            )}
            {overdue > 0 && (
                <Badge tone="warning" icon={TriangleAlert}>
                    {overdue === 1 ? "1 mes atrasado" : `${overdue} meses atrasados`}
                </Badge>
            )}
            {overdue === 0 && lot.pending_count > 0 && <ChargeBadge status="pending" />}
            {lot.has_unverified_payment && <ChargeBadge status="pending_verification" />}
        </div>
    );
}
