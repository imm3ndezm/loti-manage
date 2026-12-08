import { useQuery } from "@tanstack/react-query";
import Card from "@/components/ui/Card";
import QueryStatus from "@/components/ui/QueryStatus";
import { getSettings, SETTINGS_KEY } from "@/modules/settings/api";
import LogoForm from "@/modules/settings/components/LogoForm";
import SettingsForm from "@/modules/settings/components/SettingsForm";

const COMPANY_FIELDS = [{ name: "company_name", label: "Nombre de la empresa" }];

const BANK_FIELDS = [
    {
        name: "bank_account",
        label: "Cuenta para transferencias",
        hint: "Banco, tipo, número y titular, como los recibirá el cliente.",
        type: "textarea",
    },
];

const SYSTEM_FIELDS = [
    {
        name: "overdue_charges_for_cut_off",
        label: "Cobros vencidos para corte",
        hint: "Con esta cantidad, el lote aparece en la lista para corte.",
        type: "number",
    },
    {
        name: "unread_months_for_urgent_alert",
        label: "Meses sin lectura para alerta urgente",
        type: "number",
    },
    {
        name: "months_for_estimate",
        label: "Meses para el promedio del cobro estimado",
        type: "number",
    },
    {
        name: "idle_minutes",
        label: "Minutos sin actividad para cerrar la sesión",
        hint: "De 15 a 480 minutos (8 horas). El valor inicial es 120 (2 horas).",
        type: "number",
    },
];

export default function Settings() {
    const query = useQuery({ queryKey: SETTINGS_KEY, queryFn: getSettings });
    const settings = query.data;

    if (!settings) {
        return (
            <QueryStatus
                query={query}
                loadingLabel="Cargando configuración"
                errorMessage="No se pudo cargar la configuración."
            />
        );
    }

    return (
        <div className="max-w-2xl space-y-4">
            <Card as="section" title="Empresa">
                <div className="space-y-6">
                    <LogoForm settings={settings} />
                    <SettingsForm settings={settings} fields={COMPANY_FIELDS} />
                </div>
            </Card>
            <Card
                as="section"
                title="Cuenta bancaria"
                description="Los cobradores podrán copiarla al registrar una transferencia."
            >
                <SettingsForm settings={settings} fields={BANK_FIELDS} />
            </Card>
            <Card as="section" title="Valores del sistema" description="Cada cambio queda en la auditoría.">
                <SettingsForm settings={settings} fields={SYSTEM_FIELDS} />
            </Card>
        </div>
    );
}
