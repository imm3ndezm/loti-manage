import Badge from "@/components/ui/Badge";
import { CORRECTION_STATUSES, PAYMENT_STATUSES } from "@/modules/payments/constants";

const StatusBadge = ({ status: { tone, icon, label } }) => (
    <Badge tone={tone} icon={icon}>
        {label}
    </Badge>
);

export const PaymentStatusBadge = ({ status }) => <StatusBadge status={PAYMENT_STATUSES[status]} />;

export const CorrectionStatusBadge = ({ status }) => <StatusBadge status={CORRECTION_STATUSES[status]} />;
