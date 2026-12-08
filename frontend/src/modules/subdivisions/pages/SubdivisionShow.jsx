import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, CircleOff, LandPlot, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import DetailList from "@/components/ui/DetailList";
import Dropdown from "@/components/ui/Dropdown";
import Modal from "@/components/ui/Modal";
import QueryStatus from "@/components/ui/QueryStatus";
import TextLink from "@/components/ui/TextLink";
import { ROLES } from "@/constants/roles";
import useAuth from "@/hooks/useAuth";
import { formatNumber } from "@/lib/format";
import { toast } from "@/lib/toast";
import { lotKeys } from "@/modules/lots/api";
import { deleteSubdivision, getSubdivision, subdivisionKeys, updateSubdivision } from "@/modules/subdivisions/api";
import AddLotsForm from "@/modules/subdivisions/components/AddLotsForm";
import { dueDayLabel } from "@/modules/subdivisions/components/DueDaySelect";
import EditSubdivisionForm from "@/modules/subdivisions/components/EditSubdivisionForm";
import RateForm from "@/modules/subdivisions/components/RateForm";
import RateHistory from "@/modules/subdivisions/components/RateHistory";

const CONFIRMATIONS = {
    deactivate: {
        title: "Desactivar lotificación",
        description: "Sus cobradores dejarán de verla. No se borra nada y puede activarla de nuevo.",
        confirmLabel: "Desactivar",
        variant: "danger",
        run: ({ id }) => updateSubdivision({ id, is_active: false }),
        success: "Lotificación desactivada",
    },
    activate: {
        title: "Activar lotificación",
        description: "Sus cobradores asignados volverán a verla.",
        confirmLabel: "Activar",
        run: ({ id }) => updateSubdivision({ id, is_active: true }),
        success: "Lotificación activada",
    },
    delete: {
        title: "Borrar lotificación",
        description:
            "Se borrará con todos sus lotes y tarifas, y no se puede deshacer. Solo es posible si ningún lote tiene clientes ni medidores.",
        confirmLabel: "Borrar",
        variant: "danger",
        run: ({ id }) => deleteSubdivision(id),
        success: "Lotificación borrada",
    },
};

const MODALS = { edit: "Editar lotificación", rate: "Nueva tarifa", lots: "Agregar lotes" };

export default function SubdivisionShow() {
    const { subdivisionId } = useParams();
    const { user } = useAuth();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [modal, setModal] = useState(null); // clave de MODALS
    const [confirming, setConfirming] = useState(null); // clave de CONFIRMATIONS

    const isAdmin = user.role === ROLES.ADMIN;
    const query = useQuery({
        queryKey: subdivisionKeys.detail(subdivisionId),
        queryFn: () => getSubdivision(subdivisionId),
    });
    const subdivision = query.data;

    const action = useMutation({
        mutationFn: (type) => CONFIRMATIONS[type].run(subdivision),
        meta: { toastValidation: true },
        onSuccess: (_result, type) => {
            toast.success(CONFIRMATIONS[type].success);
            if (type === "delete") {
                navigate("/subdivisions", { replace: true });
                queryClient.removeQueries({ queryKey: subdivisionKeys.detail(subdivisionId) });
                queryClient.invalidateQueries({ queryKey: lotKeys.all });
                queryClient.invalidateQueries({ queryKey: subdivisionKeys.list });
            } else {
                queryClient.invalidateQueries({ queryKey: subdivisionKeys.all });
            }
        },
        onSettled: () => setConfirming(null),
    });

    if (!subdivision) {
        return (
            <QueryStatus
                query={query}
                loadingLabel="Cargando lotificación"
                errorMessage="No se pudo cargar la lotificación."
            />
        );
    }

    const closeWith = (message, detail) => {
        setModal(null);
        toast.success(message, detail);
    };
    const formProps = { subdivision, onCancel: () => setModal(null) };
    const confirmation = CONFIRMATIONS[confirming];

    return (
        <div className="space-y-4">
            <TextLink to="/subdivisions" className="inline-block text-sm">
                Volver a lotificaciones
            </TextLink>

            <Card as="section">
                <div className="mb-4 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                        <h2 className="text-xl font-semibold break-words">{subdivision.name}</h2>
                        <div className="mt-1">
                            {subdivision.is_active ? (
                                <Badge tone="success" icon={CircleCheck}>
                                    Activa
                                </Badge>
                            ) : (
                                <Badge icon={CircleOff}>Inactiva</Badge>
                            )}
                        </div>
                    </div>
                    {isAdmin && (
                        <Dropdown
                            label="Acciones de la lotificación"
                            items={[
                                { label: "Editar", icon: Pencil, onClick: () => setModal("edit") },
                                subdivision.is_active
                                    ? { label: "Desactivar", icon: CircleOff, onClick: () => setConfirming("deactivate") }
                                    : { label: "Activar", icon: CircleCheck, onClick: () => setConfirming("activate") },
                                { label: "Borrar", icon: Trash2, onClick: () => setConfirming("delete"), danger: true },
                            ]}
                        />
                    )}
                </div>
                <DetailList
                    items={[
                        ["Código", subdivision.code],
                        ["Fecha límite de pago", dueDayLabel(subdivision.payment_due_day)],
                        ["Cobradores", subdivision.collectors.map(({ name }) => name).join(", ") || "Sin asignar"],
                    ]}
                />
            </Card>

            <Card as="section" title="Lotes">
                <DetailList
                    items={[
                        ["Total", formatNumber(subdivision.lots_count)],
                        [
                            "Sin completar",
                            subdivision.incomplete_lots_count > 0 ? (
                                <TextLink to={`/lots?subdivision=${subdivision.id}&data=incomplete`}>
                                    {formatNumber(subdivision.incomplete_lots_count)} por completar
                                </TextLink>
                            ) : (
                                "Ninguno"
                            ),
                        ],
                    ]}
                />
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <Button icon={LandPlot} onClick={() => navigate(`/lots?subdivision=${subdivision.id}`)}>
                        Ver lotes
                    </Button>
                    <Button variant="secondary" icon={Plus} onClick={() => setModal("lots")}>
                        Agregar lotes
                    </Button>
                </div>
            </Card>

            <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-semibold lg:text-base">Tarifas</h2>
                    {isAdmin && (
                        <Button variant="secondary" icon={Plus} onClick={() => setModal("rate")}>
                            Nueva tarifa
                        </Button>
                    )}
                </div>
                <RateHistory rates={subdivision.rates} currentId={subdivision.current_rate?.id} />
            </section>

            <Modal open={modal !== null} onClose={() => setModal(null)} title={MODALS[modal]}>
                {modal === "edit" && <EditSubdivisionForm {...formProps} onSaved={() => closeWith("Cambios guardados")} />}
                {modal === "rate" && <RateForm {...formProps} onSaved={() => closeWith("Tarifa guardada")} />}
                {modal === "lots" && (
                    <AddLotsForm
                        {...formProps}
                        onSaved={(created) => closeWith("Lotes creados", `Se agregaron ${formatNumber(created)}.`)}
                    />
                )}
            </Modal>

            <ConfirmDialog
                open={confirming !== null}
                onClose={() => setConfirming(null)}
                onConfirm={() => action.mutate(confirming)}
                loading={action.isPending}
                title={confirmation?.title}
                description={confirmation?.description}
                confirmLabel={confirmation?.confirmLabel}
                variant={confirmation?.variant}
            />
        </div>
    );
}
