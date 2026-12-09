import { useState } from "react";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import Modal from "@/components/ui/Modal";
import ModalActions from "@/components/ui/ModalActions";
import Textarea from "@/components/ui/Textarea";

function NoteForm({ description, label, required, error, confirmLabel, variant, loading, confirmDisabled, onConfirm, onClose, children }) {
    const [note, setNote] = useState("");
    const isEmpty = (required && note.trim() === "") || confirmDisabled;

    return (
        <form
            noValidate
            className="space-y-4"
            onSubmit={(event) => {
                event.preventDefault();
                if (!isEmpty) onConfirm(note.trim() || null);
            }}
        >
            {description && <div className="space-y-2 text-base text-cool-steel-700 lg:text-sm">{description}</div>}
            {children}
            <FormField label={required ? label : `${label} (opcional)`} error={error}>
                <Textarea rows={3} maxLength={255} value={note} onChange={(event) => setNote(event.target.value)} />
            </FormField>
            <ModalActions>
                <Button variant="secondary" onClick={onClose} disabled={loading}>
                    Cancelar
                </Button>
                <Button type="submit" variant={variant} loading={loading} disabled={isEmpty}>
                    {confirmLabel}
                </Button>
            </ModalActions>
        </form>
    );
}

/**
 * Confirmación con una nota: motivo de un rechazo, de una corrección o de un corte.
 * La nota se borra cada vez que se abre.
 */
export default function NoteDialog({
    open,
    onClose,
    title,
    label = "Nota",
    required = false,
    confirmLabel = "Confirmar",
    variant = "primary",
    loading = false,
    ...props
}) {
    return (
        <Modal open={open} onClose={onClose} title={title} dismissible={!loading}>
            {open && (
                <NoteForm
                    label={label}
                    required={required}
                    confirmLabel={confirmLabel}
                    variant={variant}
                    loading={loading}
                    onClose={onClose}
                    {...props}
                />
            )}
        </Modal>
    );
}
