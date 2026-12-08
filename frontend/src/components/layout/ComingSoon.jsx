import { Hammer } from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";

/** Pantallas del menú que llegan en otras fases. */
export default function ComingSoon() {
    return <EmptyState icon={Hammer} message="Disponible próximamente." />;
}
