import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Gauge, Pencil, Replace, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import LotDataBadge from "@/components/shared/LotDataBadge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import DetailList from "@/components/ui/DetailList";
import Dropdown from "@/components/ui/Dropdown";
import Modal from "@/components/ui/Modal";
import QueryStatus from "@/components/ui/QueryStatus";
import TextLink from "@/components/ui/TextLink";
import { formatDate, formatNumber } from "@/lib/format";
import { toast } from "@/lib/toast";
import { collectionKeys } from "@/modules/collection/api";
import ReadingHistory from "@/modules/collection/components/ReadingHistory";
import { deleteLot, getLot, lotKeys } from "@/modules/lots/api";
import LotForm from "@/modules/lots/components/LotForm";
import LotPayments from "@/modules/lots/components/LotPayments";
import ServicePanel from "@/modules/lots/components/ServicePanel";
import { deleteMeter } from "@/modules/meters/api";
import MeterChangeForm from "@/modules/meters/components/MeterChangeForm";
import MeterForm from "@/modules/meters/components/MeterForm";
import MeterHistory from "@/modules/meters/components/MeterHistory";
import { subdivisionKeys } from "@/modules/subdivisions/api";

const MODALS = {
    lot: "Editar lote",
    register: "Registrar medidor",
    correct: "Corregir medidor",
    change: "Cambiar medidor",
};

const CONFIRMATIONS = {
    lot: {
        title: "Borrar lote",
        description: ({ code }) => `Se borrará el lote ${code}. Esta acción no se puede deshacer.`,
        run: ({ id }) => deleteLot(id),
        success: "Lote borrado",
    },
    meter: {
        title: "Quitar medidor",
        description: ({ meter }) =>
            `Úselo solo si el medidor ${meter?.serial_number} se registró por error. Si se reemplazó, registre un cambio de medidor.`,
        run: ({ meter }) => deleteMeter(meter.id),
        success: "Medidor quitado",
    },
};

const customerText = (customer) => (customer ? `${customer.full_name} · ${customer.phone}` : "Falta");

export default function LotShow() {
    const { lotId } = useParams();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [modal, setModal] = useState(null); // clave de MODALS
    const [confirming, setConfirming] = useState(null); // clave de CONFIRMATIONS

    const query = useQuery({ queryKey: lotKeys.detail(lotId), queryFn: () => getLot(lotId) });
    const lot = query.data;

    const refresh = () => {
        queryClient.invalidateQueries({ queryKey: lotKeys.all });
        queryClient.invalidateQueries({ queryKey: subdivisionKeys.all });
        queryClient.invalidateQueries({ queryKey: collectionKeys.all });
    };

    const remove = useMutation({
        mutationFn: (type) => CONFIRMATIONS[type].run(lot),
        meta: { toastValidation: true },
        onSuccess: (_result, type) => {
            toast.success(CONFIRMATIONS[type].success);
            if (type === "lot") {
                navigate(`/lots?subdivision=${lot.subdivision.id}`, { replace: true });
                queryClient.removeQueries({ queryKey: lotKeys.detail(lotId) });
            }
            refresh();
        },
        onSettled: () => setConfirming(null),
    });

    if (!lot) {
        return <QueryStatus query={query} loadingLabel="Cargando lote" errorMessage="No se pudo cargar el lote." />;
    }

    const onSaved = (message) => () => {
        setModal(null);
        refresh();
        toast.success(message);
    };
    const onCancel = () => setModal(null);
    const isEmpty = !lot.owner && !lot.payer && lot.meters.length === 0;
    const confirmation = CONFIRMATIONS[confirming];

    return (
        <div className="space-y-4">
            <TextLink to={`/lots?subdivision=${lot.subdivision.id}`} className="inline-block text-sm">
                Ver lotes de {lot.subdivision.name}
            </TextLink>

            <Card as="section">
                <div className="flex items-center justify-between gap-2">
                    <h2 className="min-w-0 text-xl font-semibold break-words tabular-nums">{lot.code}</h2>
                    <div className="flex shrink-0">
                        <Button variant="secondary" icon={Pencil} onClick={() => setModal("lot")}>
                            Editar
                        </Button>
                        {/* Solo se borra un lote creado por error, sin datos. */}
                        {isEmpty && (
                            <Dropdown
                                label="Más acciones del lote"
                                items={[
                                    { label: "Borrar lote", icon: Trash2, onClick: () => setConfirming("lot"), danger: true },
                                ]}
                            />
                        )}
                    </div>
                </div>
                <div className="mt-1 mb-4">
                    <LotDataBadge missing={lot.missing} />
                </div>
                <DetailList
                    items={[
                        ["Lotificación", lot.subdivision.name],
                        ["Manzana y número", `${lot.block}, ${lot.number}`],
                        ["Propietario", customerText(lot.owner)],
                        ["Responsable de pago", lot.payer ? customerText(lot.payer) : "El propietario"],
                    ]}
                />
                {lot.missing.length > 0 && (
                    <p className="mt-4 text-sm text-cool-steel-600">
                        El lote no se puede leer ni cobrar hasta completar sus datos.
                    </p>
                )}
            </Card>

            <Card as="section" title="Medidor">
                {lot.meter ? (
                    <>
                        <DetailList
                            items={[
                                ["Número", lot.meter.serial_number],
                                ["Instalado", formatDate(lot.meter.installed_at)],
                                ["Lectura inicial", `${formatNumber(lot.meter.initial_reading)} m³`],
                            ]}
                        />
                        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                            <Button icon={Replace} onClick={() => setModal("change")}>
                                Cambiar medidor
                            </Button>
                            <Button variant="secondary" icon={Pencil} onClick={() => setModal("correct")}>
                                Corregir datos
                            </Button>
                            {lot.meters.length === 1 && (
                                <Button variant="secondary" icon={Trash2} onClick={() => setConfirming("meter")}>
                                    Quitar
                                </Button>
                            )}
                        </div>
                    </>
                ) : (
                    <div className="space-y-3">
                        <p className="text-base text-cool-steel-700 lg:text-sm">Este lote todavía no tiene medidor.</p>
                        <Button icon={Gauge} onClick={() => setModal("register")}>
                            Registrar medidor
                        </Button>
                    </div>
                )}
            </Card>

            {lot.missing.length === 0 && <ServicePanel lot={lot} />}

            {lot.meters.length > 0 && (
                <section className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="text-lg font-semibold lg:text-base">Lecturas y cobros</h2>
                        <TextLink to={`/collect/${lot.id}`} className="inline-flex min-h-12 items-center lg:min-h-0 lg:text-sm">
                            Leer o cobrar
                        </TextLink>
                    </div>
                    <ReadingHistory lot={lot} />
                </section>
            )}

            <section className="space-y-3">
                <h2 className="text-lg font-semibold lg:text-base">Pagos</h2>
                <LotPayments lot={lot} />
            </section>

            {lot.meters.length > 1 && (
                <section className="space-y-3">
                    <h2 className="text-lg font-semibold lg:text-base">Historial de medidores</h2>
                    <MeterHistory meters={lot.meters} />
                </section>
            )}

            <Modal open={modal !== null} onClose={onCancel} title={MODALS[modal]}>
                {modal === "lot" && <LotForm lot={lot} onSaved={onSaved("Cambios guardados")} onCancel={onCancel} />}
                {modal === "register" && (
                    <MeterForm lotId={lot.id} onSaved={onSaved("Medidor registrado")} onCancel={onCancel} />
                )}
                {modal === "correct" && (
                    <MeterForm
                        lotId={lot.id}
                        meter={lot.meter}
                        onSaved={onSaved("Cambios guardados")}
                        onCancel={onCancel}
                    />
                )}
                {modal === "change" && (
                    <MeterChangeForm
                        lotId={lot.id}
                        meter={lot.meter}
                        onSaved={onSaved("Cambio registrado")}
                        onCancel={onCancel}
                    />
                )}
            </Modal>

            <ConfirmDialog
                open={confirming !== null}
                onClose={() => setConfirming(null)}
                onConfirm={() => remove.mutate(confirming)}
                loading={remove.isPending}
                title={confirmation?.title}
                description={confirmation?.description(lot)}
                confirmLabel={confirming === "meter" ? "Quitar" : "Borrar"}
                variant="danger"
            />
        </div>
    );
}
