import { SearchX } from "lucide-react";
import HomeLink from "@/components/layout/HomeLink";
import EmptyState from "@/components/ui/EmptyState";

export default function NotFound() {
    return <EmptyState icon={SearchX} message="Esta pantalla no existe." action={<HomeLink />} />;
}
