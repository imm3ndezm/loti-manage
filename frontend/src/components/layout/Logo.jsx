import { Droplets } from "lucide-react";
import { useState } from "react";

const SIZES = { sm: "size-6", md: "size-8", lg: "size-16" };
// Un logo horizontal ocupa más ancho: con el mismo alto se sigue leyendo.
const IMAGE_SIZES = { sm: "h-6 max-w-16", md: "h-8 max-w-24", lg: "h-16 max-w-56" };
const ICON_SIZES = { sm: 14, md: 18, lg: 36 };

/** Sin imagen, o si no carga, muestra un ícono. CompanyLogo le pasa los de la configuración. */
export default function Logo({ src, name = "LotiManage", size = "md", showName = false }) {
    const [failed, setFailed] = useState(false);
    const showImage = src && !failed;

    return (
        <div className="flex min-w-0 items-center gap-2">
            {showImage ? (
                <img
                    src={src}
                    alt={showName ? "" : name}
                    className={`${IMAGE_SIZES[size]} w-auto shrink-0 rounded-sm object-contain`}
                    onError={() => setFailed(true)}
                />
            ) : (
                <span
                    className={`${SIZES[size]} flex shrink-0 items-center justify-center rounded-sm bg-pale-sky-600 text-white`}
                    {...(showName ? { "aria-hidden": true } : { role: "img", "aria-label": name })}
                >
                    <Droplets size={ICON_SIZES[size]} aria-hidden="true" />
                </span>
            )}
            {showName && <span className="truncate font-semibold text-cool-steel-900">{name}</span>}
        </div>
    );
}
