import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import CompanyLogo from "@/components/layout/CompanyLogo";
import { findNavItem } from "@/constants/navigation";

export default function Topbar() {
    const title = findNavItem(useLocation().pathname)?.label ?? "LotiManage";

    useEffect(() => {
        document.title = title === "LotiManage" ? title : `${title} · LotiManage`;
    }, [title]);

    return (
        <header className="flex h-14 items-center gap-3 border-b border-cool-steel-200 bg-white px-4 lg:px-6">
            <div className="lg:hidden">
                <CompanyLogo />
            </div>
            <h1 className="truncate text-xl font-semibold">{title}</h1>
        </header>
    );
}
