import { CircleCheck, TriangleAlert } from "lucide-react";
import Badge from "@/components/ui/Badge";

const LABELS = { owner: "propietario", meter: "medidor" };

/** Dice qué falta para poder leer y cobrar el lote. */
export default function LotDataBadge({ missing }) {
    return missing.length === 0 ? (
        <Badge tone="success" icon={CircleCheck}>
            Completo
        </Badge>
    ) : (
        <Badge tone="warning" icon={TriangleAlert}>
            Falta {missing.map((item) => LABELS[item]).join(" y ")}
        </Badge>
    );
}
