import { Droplets } from "lucide-react";
import { useState } from "react";

const SIZES = { sm: "size-6", md: "size-8", lg: "size-16" };
const ICON_SIZES = { sm: 14, md: 18, lg: 36 };

/** Sin imagen, o si no carga, muestra un ícono. La imagen vendrá de la configuración (fase 2). */
export default function Logo({ src, name = "LotiManage", size = "md", showName = false }) {
    const [failed, setFailed] = useState(false);
    const showImage = src && !failed;

    return (
        <div className="flex items-center gap-2">
            {showImage ? (
                <img
                    src={src}
                    alt={name}
                    className={`${SIZES[size]} rounded-sm object-contain`}
                    onError={() => setFailed(true)}
                />
            ) : (
                <span
                    className={`${SIZES[size]} flex items-center justify-center rounded-sm bg-pale-sky-600 text-white`}
                    aria-label={name}
                    role="img"
                >
                    <Droplets size={ICON_SIZES[size]} aria-hidden="true" />
                </span>
            )}
            {showName && <span className="font-semibold text-cool-steel-900">{name}</span>}
        </div>
    );
}
