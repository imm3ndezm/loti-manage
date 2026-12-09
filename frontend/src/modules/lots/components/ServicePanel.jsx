import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, CircleOff, PlugZap, Power } from "lucide-react";
import { useState } from "react";
import NoteDialog from "@/components/shared/NoteDialog";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import DetailList from "@/components/ui/DetailList";
import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import QueryStatus from "@/components/ui/QueryStatus";
import { fieldErrors } from "@/lib/errors";
import { formatDateTime, formatMoney, formatNumber } from "@/lib/format";
import { toast } from "@/lib/toast";
import { alertKeys } from "@/modules/alerts/api";
import { collectionKeys } from "@/modules/collection/api";
import { ServiceBadge } from "@/modules/collection/components/StatusBadges";
import { changeServiceStatus, cutOff, getService, lotKeys, reconnect, serviceKey } from "@/modules/lots/api";

const EVENTS = {
    cut_off: "Corte",
    reconnection: "Reconexión",
    no_service: "Sin servicio",
    service_restored: "Servicio restablecido",
};

const eventText = (event) =>
    [
        EVENTS[event.type],
        event.reading_value !== null && `lectura ${formatNumber(event.reading_value)} m³`,
        event.fee_amount !== null && `cargo ${formatMoney(event.fee_amount)}`,
        event.note,
    ]
        .filter(Boolean)
        .join(" · ");

/** La lectura del medidor al reconectar: desde ahí se cuentan los m³ del cobro de reconexión. */
function ReadingInput({ value, onChange, error, lastReading }) {
    return (
        <FormField
            label="Lectura del medidor (m³)"
            hint={`Se cobran los m³ desde la última lectura, ${formatNumber(lastReading)}.`}
            error={error}
        >
            <Input
                inputMode="numeric"
                autoComplete="off"
                value={value}
                onChange={(event) => onChange(event.target.value.replace(/\D/g, ""))}
            />
        </FormField>
    );
}

/** Estado del servicio del lote: corte, reconexión y "sin servicio". Solo la oficina. */
export default function ServicePanel({ lot }) {
    const queryClient = useQueryClient();
    const [dialog, setDialog] = useState(null); // cut_off, reconnection, no_service, active
    const [value, setValue] = useState("");
    const query = useQuery({ queryKey: serviceKey(lot.id), queryFn: () => getService(lot.id) });

    const mutation = useMutation({
        mutationFn: ({ type, note }) => {
            if (type === "cut_off") return cutOff({ id: lot.id, note });
            if (type === "reconnection") return reconnect({ id: lot.id, value: Number(value), note });

            return changeServiceStatus({ id: lot.id, status: type, note });
        },
        meta: { toastValidation: true },
        onSuccess: (_result, { type }) => {
            queryClient.invalidateQueries({ queryKey: lotKeys.all });
            queryClient.invalidateQueries({ queryKey: collectionKeys.all });
            queryClient.invalidateQueries({ queryKey: alertKeys.all });
            toast.success(
                { cut_off: "Corte registrado", reconnection: "Reconexión registrada", no_service: "Lote sin servicio", active: "Servicio restablecido" }[type],
            );
            close();
        },
    });
    const close = () => {
        mutation.reset();
        setValue("");
        setDialog(null);
    };

    if (!query.data) {
        return <QueryStatus query={query} loadingLabel="Cargando servicio" errorMessage="No se pudo cargar el servicio." />;
    }

    const service = query.data;
    const errors = fieldErrors(mutation.error);
    const canCutOff = service.status === "active" && service.overdue_count >= service.required_for_cut_off;
    const DIALOGS = {
        cut_off: {
            title: "Registrar corte",
            text: `El lote debe ${formatMoney(service.debt)} con ${service.overdue_count} meses vencidos. Mientras esté cortado no se lee ni tendrá cobros o recargos nuevos. Su deuda sí se puede cobrar.`,
            confirmLabel: "Registrar corte",
            variant: "danger",
        },
        reconnection: {
            title: "Registrar reconexión",
            text: `Se creará un cobro con los m³ desde la última lectura más el cargo de reconexión de ${formatMoney(service.reconnection_fee ?? 0)}. El cobrador lo cobra en la visita.`,
            confirmLabel: "Registrar reconexión",
        },
        no_service: {
            title: "Dejar sin servicio",
            text: "El lote no se leerá ni tendrá cobros nuevos, por ejemplo porque está deshabitado. Su deuda sí se puede cobrar.",
            confirmLabel: "Dejar sin servicio",
            required: true,
            label: "Motivo",
        },
        active: {
            title: "Restablecer servicio",
            text: "El lote se vuelve a leer y a cobrar desde la próxima visita.",
            confirmLabel: "Restablecer servicio",
            required: true,
            label: "Motivo",
        },
    };
    const config = DIALOGS[dialog];

    return (
        <Card as="section" title="Servicio">
            <div className="space-y-4">
                <div className="flex flex-wrap gap-1">
                    {service.status === "active" ? (
                        <Badge tone="success" icon={Power}>
                            Activo
                        </Badge>
                    ) : (
                        <ServiceBadge status={service.status} />
                    )}
                    {canCutOff && (
                        <Badge tone="danger" icon={Ban}>
                            Para corte
                        </Badge>
                    )}
                </div>
                <DetailList
                    items={[
                        ["Deuda de hoy", formatMoney(service.debt)],
                        ["Cobros vencidos", `${service.overdue_count} (el corte pide ${service.required_for_cut_off})`],
                    ]}
                />
                <div className="flex flex-col gap-2 sm:flex-row">
                    {service.status === "active" && (
                        <>
                            <Button variant="danger" icon={Ban} disabled={!canCutOff} onClick={() => setDialog("cut_off")}>
                                Registrar corte
                            </Button>
                            <Button variant="secondary" icon={CircleOff} onClick={() => setDialog("no_service")}>
                                Dejar sin servicio
                            </Button>
                        </>
                    )}
                    {service.status === "cut_off" && (
                        <Button
                            icon={PlugZap}
                            disabled={Number(service.debt) > 0 || service.last_reading === null}
                            onClick={() => setDialog("reconnection")}
                        >
                            Registrar reconexión
                        </Button>
                    )}
                    {service.status === "no_service" && (
                        <Button icon={Power} onClick={() => setDialog("active")}>
                            Restablecer servicio
                        </Button>
                    )}
                </div>
                {service.status === "cut_off" && Number(service.debt) > 0 && (
                    <p className="text-base text-cool-steel-700 lg:text-sm">
                        Para reconectar, el cliente debe pagar toda la deuda en la visita.
                    </p>
                )}
                {service.events.length > 0 && (
                    <div>
                        <h3 className="text-base font-semibold lg:text-sm">Historial</h3>
                        <ul className="mt-2 space-y-1 text-base lg:text-sm">
                            {service.events.map((event) => (
                                <li key={event.id}>
                                    <span className="text-cool-steel-600">{formatDateTime(event.occurred_at)}</span>{" "}
                                    {eventText(event)} · {event.user}
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>

            <NoteDialog
                open={dialog !== null}
                onClose={close}
                title={config?.title}
                description={config && <p>{config.text}</p>}
                label={config?.label}
                required={config?.required}
                error={errors.note ?? errors.status ?? errors.lot}
                confirmLabel={config?.confirmLabel}
                variant={config?.variant}
                loading={mutation.isPending}
                confirmDisabled={dialog === "reconnection" && value === ""}
                onConfirm={(note) => mutation.mutate({ type: dialog, note })}
            >
                {dialog === "reconnection" && (
                    <ReadingInput value={value} onChange={setValue} error={errors.value} lastReading={service.last_reading} />
                )}
            </NoteDialog>
        </Card>
    );
}
