import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import ModalActions from "@/components/ui/ModalActions";

export default function ConfirmDialog({
    open,
    onClose,
    onConfirm,
    title,
    description,
    confirmLabel = "Confirmar",
    variant = "primary",
    loading = false,
}) {
    return (
        <Modal open={open} onClose={onClose} title={title} dismissible={!loading}>
            <p className="text-base text-cool-steel-700 lg:text-sm">{description}</p>
            <ModalActions>
                <Button variant="secondary" onClick={onClose} disabled={loading}>
                    Cancelar
                </Button>
                <Button variant={variant} onClick={onConfirm} loading={loading}>
                    {confirmLabel}
                </Button>
            </ModalActions>
        </Modal>
    );
}
