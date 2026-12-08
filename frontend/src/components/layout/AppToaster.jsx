import { Toaster } from "sonner";
import { useIsDesktop } from "@/hooks/useMediaQuery";

/** Un solo Toaster para toda la app. En celular va arriba al centro, para no tapar los botones. */
export default function AppToaster() {
    const isDesktop = useIsDesktop();

    return (
        <Toaster
            theme="light"
            position={isDesktop ? "top-right" : "top-center"}
            containerAriaLabel="Avisos"
            toastOptions={{
                classNames: {
                    toast: "rounded-md! border! font-sans! shadow-sm!",
                    title: "text-sm! font-medium!",
                    description: "text-sm! text-inherit!",
                    success: "border-sea-green-200! bg-sea-green-50! text-sea-green-800!",
                    error: "border-red-200! bg-red-50! text-red-800!",
                    warning: "border-amber-200! bg-amber-50! text-amber-800!",
                    info: "border-air-force-blue-200! bg-air-force-blue-50! text-air-force-blue-800!",
                },
            }}
        />
    );
}
