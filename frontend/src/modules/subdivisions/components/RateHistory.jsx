import Badge from "@/components/ui/Badge";
import Table from "@/components/ui/Table";
import { formatMoney, formatMonth, today } from "@/lib/format";

function RateStatus({ rate, currentId }) {
    if (rate.id === currentId) return <Badge tone="success">Vigente</Badge>;

    return rate.month > today().slice(0, 7) ? <Badge tone="info">Programada</Badge> : <Badge>Anterior</Badge>;
}

export default function RateHistory({ rates, currentId }) {
    const columns = [
        { key: "month", header: "Desde", primary: true, render: ({ month }) => formatMonth(month) },
        { key: "status", header: "Estado", render: (rate) => <RateStatus rate={rate} currentId={currentId} /> },
        {
            key: "price",
            header: "Precio por m³",
            align: "right",
            render: ({ price_per_m3 }) => formatMoney(price_per_m3),
        },
        { key: "late_fee", header: "Recargo", align: "right", render: ({ late_fee }) => formatMoney(late_fee) },
        {
            key: "reconnection_fee",
            header: "Reconexión",
            align: "right",
            render: ({ reconnection_fee }) => formatMoney(reconnection_fee),
        },
        { key: "author", header: "Registró", render: ({ author }) => author ?? "Sistema" },
    ];

    return <Table caption="Historial de tarifas" columns={columns} rows={rates} />;
}
