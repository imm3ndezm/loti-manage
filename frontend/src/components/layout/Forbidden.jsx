import { Lock } from "lucide-react";
import HomeLink from "@/components/layout/HomeLink";
import EmptyState from "@/components/ui/EmptyState";

export default function Forbidden() {
    return <EmptyState icon={Lock} message="No tiene permiso para ver esta pantalla." action={<HomeLink />} />;
}
