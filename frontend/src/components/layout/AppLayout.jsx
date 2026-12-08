import { Outlet } from "react-router-dom";
import BottomNav from "@/components/layout/BottomNav";
import OfflineBanner from "@/components/layout/OfflineBanner";
import Sidebar from "@/components/layout/Sidebar";
import Topbar from "@/components/layout/Topbar";
import { useIsDesktop } from "@/hooks/useMediaQuery";

/** Menú lateral en computadora, barra inferior en celular. */
export default function AppLayout() {
    const isDesktop = useIsDesktop();

    return (
        <div className="min-h-dvh lg:pl-64">
            {isDesktop && <Sidebar />}
            <div className="sticky top-0 z-20">
                <OfflineBanner />
                <Topbar />
            </div>
            <main className="mx-auto max-w-7xl p-4 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:p-6">
                <Outlet />
            </main>
            {!isDesktop && <BottomNav />}
        </div>
    );
}
