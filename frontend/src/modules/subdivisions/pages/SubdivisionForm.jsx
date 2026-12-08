import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import { fieldErrors, isValidationError } from "@/lib/errors";
import { formatNumber } from "@/lib/format";
import { maskCode } from "@/lib/masks";
import { toast } from "@/lib/toast";
import { lotKeys } from "@/modules/lots/api";
import { createSubdivision, subdivisionKeys } from "@/modules/subdivisions/api";
import { codeRange, newBlock, toPayload, totalLots } from "@/modules/subdivisions/blocks";
import BlocksEditor from "@/modules/subdivisions/components/BlocksEditor";
import DueDaySelect from "@/modules/subdivisions/components/DueDaySelect";
import RateFields from "@/modules/subdivisions/components/RateFields";

/** Crea la lotificación con su tarifa y todos sus lotes, después de confirmar los códigos. */
export default function SubdivisionForm() {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [confirming, setConfirming] = useState(false);
    const [values, setValues] = useState({
        name: "",
        code: "",
        payment_due_day: null,
        price_per_m3: "",
        late_fee: "",
        reconnection_fee: "5.00",
    });
    const [blocks, setBlocks] = useState(() => [newBlock({ block: "A" })]);
    const set = (changes) => setValues((current) => ({ ...current, ...changes }));

    const mutation = useMutation({
        mutationFn: () => createSubdivision({ ...values, blocks: toPayload(blocks) }),
        onSuccess: (subdivision) => {
            queryClient.invalidateQueries({ queryKey: subdivisionKeys.all });
            queryClient.invalidateQueries({ queryKey: lotKeys.all });
            toast.success("Lotificación creada", `Con ${formatNumber(subdivision.lots_count)} lotes.`);
            navigate(`/subdivisions/${subdivision.id}`, { replace: true });
        },
        onError: (error) => {
            setConfirming(false);
            if (isValidationError(error)) toast.error("Revise los datos marcados");
        },
    });
    const errors = fieldErrors(mutation.error);

    const ranges = blocks.map((block) => codeRange(values.code, block));
    const isComplete =
        values.name.trim() && values.price_per_m3 && values.late_fee && values.reconnection_fee && ranges.every(Boolean);

    const submit = (event) => {
        event.preventDefault();
        setConfirming(true);
    };

    return (
        <form onSubmit={submit} noValidate className="max-w-2xl space-y-4">
            <Card as="section" title="Datos">
                <div className="space-y-4">
                    <FormField label="Nombre" error={errors.name}>
                        <Input required value={values.name} onChange={(event) => set({ name: event.target.value })} />
                    </FormField>
                    <FormField
                        label="Código"
                        hint="Letras y números, por ejemplo LP. Es el inicio del código de cada lote y después no se puede cambiar."
                        error={errors.code}
                    >
                        <Input
                            required
                            autoComplete="off"
                            value={values.code}
                            onChange={(event) => set({ code: maskCode(event.target.value) })}
                        />
                    </FormField>
                    <FormField label="Fecha límite de pago" error={errors.payment_due_day}>
                        <DueDaySelect
                            value={values.payment_due_day}
                            onChange={(payment_due_day) => set({ payment_due_day })}
                        />
                    </FormField>
                </div>
            </Card>
            <Card as="section" title="Tarifa" description="Aplica desde este mes. Después puede programar cambios.">
                <RateFields values={values} onChange={set} errors={errors} />
            </Card>
            <Card
                as="section"
                title="Lotes"
                description="Se crean todos de una vez. Después se completa el propietario y el medidor de cada uno."
            >
                <BlocksEditor code={values.code} blocks={blocks} onChange={setBlocks} errors={errors} />
            </Card>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="secondary" onClick={() => navigate("/subdivisions")}>
                    Cancelar
                </Button>
                <Button type="submit" disabled={!isComplete}>
                    Revisar y crear
                </Button>
            </div>

            <ConfirmDialog
                open={confirming}
                onClose={() => setConfirming(false)}
                onConfirm={() => mutation.mutate()}
                loading={mutation.isPending}
                title={`Crear ${values.name}`}
                description={`Se crearán ${formatNumber(totalLots(blocks))} lotes: ${ranges.join(", ")}.`}
                confirmLabel="Crear lotificación"
            />
        </form>
    );
}
