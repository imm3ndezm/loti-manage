import { CircleCheck, Hourglass } from "lucide-react";
import { Link } from "react-router-dom";
import Card from "@/components/ui/Card";
import DetailList from "@/components/ui/DetailList";
import { formatMoney, formatMonth } from "@/lib/format";
import ReceiptActions from "@/modules/collection/components/ReceiptActions";
import { methodLabel } from "@/modules/collection/constants";

/** Paso 5: el pago ya está guardado. */
export default function ReceiptStep({ payment }) {
    const isConfirmed = payment.status === "confirmed";
    const Icon = isConfirmed ? CircleCheck : Hourglass;

    return (
        <div className="space-y-4">
            <Card>
                <div className="mb-4 flex items-center gap-3">
                    <Icon
                        size={32}
                        className={isConfirmed ? "text-sea-green-800" : "text-air-force-blue-800"}
                        aria-hidden="true"
                    />
                    <div role="status">
                        <p className="text-lg font-semibold">{isConfirmed ? "Pago registrado" : "Pago por verificar"}</p>
                        <p className="text-3xl font-semibold tabular-nums">{formatMoney(payment.amount)}</p>
                    </div>
                </div>
                <DetailList
                    items={[
                        ["Cliente", payment.customer],
                        ["Meses", payment.periods.map(formatMonth).join(", ")],
                        [
                            methodLabel(payment.method),
                            payment.receipt_number
                                ? `Recibo ${payment.receipt_number}`
                                : `Referencia ${payment.reference_number}`,
                        ],
                        ["Deuda pendiente", formatMoney(payment.remaining_debt)],
                    ]}
                />
            </Card>
            <ReceiptActions payment={payment} />
            <Link
                to="/collect"
                className="flex h-12 items-center justify-center rounded-sm text-base font-medium text-pale-sky-700 hover:bg-pale-sky-50 focus-visible:ring-2 focus-visible:ring-pale-sky-500 focus-visible:outline-none"
            >
                Buscar otro lote
            </Link>
        </div>
    );
}
