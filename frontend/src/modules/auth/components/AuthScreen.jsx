import { useEffect } from "react";
import CompanyLogo from "@/components/layout/CompanyLogo";
import OfflineBanner from "@/components/layout/OfflineBanner";
import Card from "@/components/ui/Card";

/** Marco de las pantallas fuera del menú: login, segundo paso y preparación de la cuenta. */
export default function AuthScreen({ title, description, children }) {
    useEffect(() => {
        document.title = `${title} · LotiManage`;
    }, [title]);

    return (
        <div className="min-h-dvh">
            <OfflineBanner />
            <main className="mx-auto flex max-w-md flex-col items-center gap-6 px-4 py-10 sm:py-16">
                <CompanyLogo size="lg" />
                <div className="space-y-1 text-center">
                    <h1 className="text-xl font-semibold">{title}</h1>
                    {description && <p className="text-base text-cool-steel-700">{description}</p>}
                </div>
                <Card className="w-full sm:p-6">{children}</Card>
            </main>
        </div>
    );
}
