import { useCallback, useSyncExternalStore } from "react";

export default function useMediaQuery(query) {
    const subscribe = useCallback(
        (onChange) => {
            const media = window.matchMedia(query);
            media.addEventListener("change", onChange);

            return () => media.removeEventListener("change", onChange);
        },
        [query],
    );

    return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}

/** Mismo corte que "lg" en Tailwind: menú lateral desde aquí, barra inferior antes. */
export const useIsDesktop = () => useMediaQuery("(min-width: 64rem)");
