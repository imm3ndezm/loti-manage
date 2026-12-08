import { useEffect, useRef } from "react";

const DEFAULT_MINUTES = 120;

const STORAGE_KEY = "loti-manage:last-activity";
const CHECK_EVERY = 30_000;
const SAVE_EVERY = 5_000;
const EVENTS = ["pointerdown", "keydown", "touchstart"];

/**
 * Cierra la sesión tras los minutos indicados sin clics, teclas ni toques.
 *
 * La hora de la última actividad se comparte entre pestañas: usar una mantiene abiertas las demás.
 */
export default function useIdleLogout(enabled, onIdle, minutes = DEFAULT_MINUTES) {
    const onIdleRef = useRef(onIdle);
    const limitRef = useRef(null);

    useEffect(() => {
        onIdleRef.current = onIdle;
        // Si el administrador cambia el tiempo, aplica sin reiniciar el conteo.
        limitRef.current = minutes * 60_000;
    });

    useEffect(() => {
        if (!enabled) return undefined;

        let last = 0;
        let fired = false;

        const save = () => {
            last = Date.now();
            try {
                localStorage.setItem(STORAGE_KEY, String(last));
            } catch {
                // Sin almacenamiento disponible se mide solo esta pestaña.
            }
        };

        const lastActivity = () => {
            try {
                return Math.max(last, Number(localStorage.getItem(STORAGE_KEY)) || 0);
            } catch {
                return last;
            }
        };

        const check = () => {
            if (!fired && Date.now() - lastActivity() >= limitRef.current) {
                fired = true;
                onIdleRef.current();
            }

            return fired;
        };

        // Se revisa antes de guardar: el primer clic después del límite no debe revivir la sesión.
        const onActivity = () => {
            if (!check() && Date.now() - last >= SAVE_EVERY) save();
        };

        save();

        const timer = setInterval(check, CHECK_EVERY);
        EVENTS.forEach((event) => window.addEventListener(event, onActivity, { passive: true }));
        document.addEventListener("visibilitychange", check);

        return () => {
            clearInterval(timer);
            EVENTS.forEach((event) => window.removeEventListener(event, onActivity));
            document.removeEventListener("visibilitychange", check);
        };
    }, [enabled]);
}
