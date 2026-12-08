import { useQuery } from "@tanstack/react-query";
import { Building2, CircleCheck, CircleOff, Plus, TriangleAlert } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import QueryStatus from "@/components/ui/QueryStatus";
import Table from "@/components/ui/Table";
import TextLink from "@/components/ui/TextLink";
import { ROLES } from "@/constants/roles";
import useAuth from "@/hooks/useAuth";
import { formatMoney, formatNumber } from "@/lib/format";
import { getSubdivisions, subdivisionKeys } from "@/modules/subdivisions/api";
import { dueDayLabel } from "@/modules/subdivisions/components/DueDaySelect";

const COLUMNS = [
    {
        key: "name",
        header: "Nombre",
        primary: true,
        render: ({ id, name, code }) => (
            <div>
                <TextLink to={`/subdivisions/${id}`}>{name}</TextLink>
                <p className="text-xs font-normal text-cool-steel-600">{code}</p>
            </div>
        ),
    },
    { key: "lots_count", header: "Lotes", align: "right", render: ({ lots_count }) => formatNumber(lots_count) },
    {
        key: "incomplete",
        header: "Sin completar",
        render: ({ id, incomplete_lots_count: count }) =>
            count > 0 ? (
                <TextLink to={`/lots?subdivision=${id}&data=incomplete`}>
                    <Badge tone="warning" icon={TriangleAlert}>
                        {formatNumber(count)} sin completar
                    </Badge>
                </TextLink>
            ) : (
                "Ninguno"
            ),
    },
    {
        key: "price",
        header: "Precio por m³",
        align: "right",
        render: ({ current_rate }) => (current_rate ? formatMoney(current_rate.price_per_m3) : "Sin tarifa"),
    },
    { key: "due", header: "Fecha límite", render: ({ payment_due_day }) => dueDayLabel(payment_due_day) },
    {
        key: "is_active",
        header: "Estado",
        render: ({ is_active }) =>
            is_active ? (
                <Badge tone="success" icon={CircleCheck}>
                    Activa
                </Badge>
            ) : (
                <Badge icon={CircleOff}>Inactiva</Badge>
            ),
    },
];

export default function SubdivisionsIndex() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const query = useQuery({ queryKey: subdivisionKeys.list, queryFn: getSubdivisions });

    const createButton = user.role === ROLES.ADMIN && (
        <Button icon={Plus} onClick={() => navigate("/subdivisions/new")}>
            Nueva lotificación
        </Button>
    );

    return (
        <div className="space-y-4">
            {query.data?.length > 0 && createButton && <div className="flex flex-col sm:items-end">{createButton}</div>}
            <QueryStatus
                query={query}
                loadingLabel="Cargando lotificaciones"
                errorMessage="No se pudieron cargar las lotificaciones."
            />
            {query.data?.length === 0 && (
                <EmptyState icon={Building2} message="Todavía no hay lotificaciones." action={createButton} />
            )}
            {query.data?.length > 0 && <Table caption="Lotificaciones" columns={COLUMNS} rows={query.data} />}
        </div>
    );
}
