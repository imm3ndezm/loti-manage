import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import Button from "@/components/ui/Button";
import ModalActions from "@/components/ui/ModalActions";
import { fieldErrors } from "@/lib/errors";
import { lotKeys } from "@/modules/lots/api";
import { addLots, subdivisionKeys } from "@/modules/subdivisions/api";
import { codeRange, newBlock, toPayload } from "@/modules/subdivisions/blocks";
import BlocksEditor from "@/modules/subdivisions/components/BlocksEditor";

/** Agrega lotes a una lotificación que ya existe: uno solo o manzanas completas. */
export default function AddLotsForm({ subdivision, onSaved, onCancel }) {
    const queryClient = useQueryClient();
    const [blocks, setBlocks] = useState(() => [newBlock({ count: "1" })]);

    const mutation = useMutation({
        mutationFn: () => addLots({ id: subdivision.id, blocks: toPayload(blocks) }),
        onSuccess: (created) => {
            queryClient.invalidateQueries({ queryKey: subdivisionKeys.all });
            queryClient.invalidateQueries({ queryKey: lotKeys.all });
            onSaved(created);
        },
    });

    const submit = (event) => {
        event.preventDefault();
        mutation.mutate();
    };

    return (
        <form onSubmit={submit} noValidate>
            <BlocksEditor
                code={subdivision.code}
                blocks={blocks}
                onChange={setBlocks}
                errors={fieldErrors(mutation.error)}
            />
            <ModalActions>
                <Button variant="secondary" onClick={onCancel} disabled={mutation.isPending}>
                    Cancelar
                </Button>
                <Button
                    type="submit"
                    loading={mutation.isPending}
                    disabled={!blocks.every((block) => codeRange(subdivision.code, block))}
                >
                    Crear lotes
                </Button>
            </ModalActions>
        </form>
    );
}
