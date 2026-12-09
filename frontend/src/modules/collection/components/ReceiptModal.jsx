import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import ReceiptActions from "@/modules/collection/components/ReceiptActions";

/** Recibo de un pago ya registrado. payment: { id, lot: { code } } o null. */
export default function ReceiptModal({ payment, onClose }) {
    return (
        <Modal open={payment !== null} onClose={onClose} title={`Recibo de ${payment?.lot.code}`}>
            {payment && <ReceiptActions payment={payment} />}
            <Button variant="ghost" className="mt-2 w-full" onClick={onClose}>
                Cerrar
            </Button>
        </Modal>
    );
}
