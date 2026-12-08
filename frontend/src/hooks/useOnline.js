import { useSyncExternalStore } from "react";

function subscribe(onChange) {
    window.addEventListener("online", onChange);
    window.addEventListener("offline", onChange);

    return () => {
        window.removeEventListener("online", onChange);
        window.removeEventListener("offline", onChange);
    };
}

export default function useOnline() {
    return useSyncExternalStore(subscribe, () => navigator.onLine);
}
