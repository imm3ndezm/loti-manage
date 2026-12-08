import Table from "@/components/ui/Table";
import { formatDate, formatNumber } from "@/lib/format";

const COLUMNS = [
    { key: "serial_number", header: "Medidor", primary: true },
    { key: "installed_at", header: "Instalado", render: ({ installed_at }) => formatDate(installed_at) },
    {
        key: "initial_reading",
        header: "Lectura inicial",
        align: "right",
        render: ({ initial_reading }) => formatNumber(initial_reading),
    },
    {
        key: "removed_at",
        header: "Retirado",
        render: ({ removed_at }) => (removed_at ? formatDate(removed_at) : "En uso"),
    },
    {
        key: "final_reading",
        header: "Lectura final",
        align: "right",
        render: ({ final_reading }) => (final_reading === null ? "—" : formatNumber(final_reading)),
    },
    { key: "removal_reason", header: "Motivo", render: ({ removal_reason }) => removal_reason ?? "—" },
];

export default function MeterHistory({ meters }) {
    return <Table caption="Historial de medidores" columns={COLUMNS} rows={meters} />;
}
