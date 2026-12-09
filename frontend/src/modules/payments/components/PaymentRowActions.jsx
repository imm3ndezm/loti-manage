import { ClipboardPen, FileText } from "lucide-react";
import Button from "@/components/ui/Button";
import Dropdown from "@/components/ui/Dropdown";
import { isActivePayment } from "@/modules/payments/constants";

/** Recibo y, si el pago sigue vigente y sin corrección abierta, pedir su corrección. */
export default function PaymentRowActions({ payment, onReceipt, onCorrect }) {
    const canCorrect = isActivePayment(payment) && payment.correction?.status !== "pending";

    return (
        <div className="flex items-center">
            <Button
                variant="ghost"
                icon={FileText}
                aria-label={`Recibo de ${payment.lot.code}`}
                onClick={() => onReceipt(payment)}
            >
                Recibo
            </Button>
            {canCorrect && (
                <Dropdown
                    label={`Más acciones del pago de ${payment.lot.code}`}
                    items={[{ label: "Pedir corrección", icon: ClipboardPen, onClick: () => onCorrect(payment) }]}
                />
            )}
        </div>
    );
}
