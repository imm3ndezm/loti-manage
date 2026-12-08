import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useIdleLogout from "@/hooks/useIdleLogout";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const MINUTE = 60_000;
const IDLE_LIMIT = 120 * MINUTE;

it("cierra la sesión a las 2 horas sin actividad, una sola vez", () => {
    const onIdle = vi.fn();
    renderHook(() => useIdleLogout(true, onIdle));

    vi.advanceTimersByTime(IDLE_LIMIT - MINUTE);
    expect(onIdle).not.toHaveBeenCalled();

    vi.advanceTimersByTime(5 * MINUTE);
    expect(onIdle).toHaveBeenCalledOnce();
});

it("un clic reinicia el conteo", () => {
    const onIdle = vi.fn();
    renderHook(() => useIdleLogout(true, onIdle));

    vi.advanceTimersByTime(IDLE_LIMIT - MINUTE);
    window.dispatchEvent(new Event("pointerdown"));
    vi.advanceTimersByTime(IDLE_LIMIT - MINUTE);

    expect(onIdle).not.toHaveBeenCalled();
});

it("la actividad en otra pestaña también cuenta", () => {
    const onIdle = vi.fn();
    renderHook(() => useIdleLogout(true, onIdle));

    vi.advanceTimersByTime(IDLE_LIMIT - MINUTE);
    localStorage.setItem("loti-manage:last-activity", String(Date.now()));
    vi.advanceTimersByTime(10 * MINUTE);

    expect(onIdle).not.toHaveBeenCalled();
});

it("el primer clic después de 2 horas no revive la sesión", () => {
    const onIdle = vi.fn();
    renderHook(() => useIdleLogout(true, onIdle));

    // La computadora estuvo suspendida: pasa el tiempo sin que corran los temporizadores.
    vi.setSystemTime(Date.now() + IDLE_LIMIT + MINUTE);
    window.dispatchEvent(new Event("pointerdown"));

    expect(onIdle).toHaveBeenCalledOnce();
});

it("no hace nada sin sesión", () => {
    const onIdle = vi.fn();
    renderHook(() => useIdleLogout(false, onIdle));

    vi.advanceTimersByTime(IDLE_LIMIT * 2);

    expect(onIdle).not.toHaveBeenCalled();
});

it("usa el tiempo configurado y acepta cambios sin reiniciar el conteo", () => {
    const onIdle = vi.fn();
    const { rerender } = renderHook(({ minutes }) => useIdleLogout(true, onIdle, minutes), {
        initialProps: { minutes: 60 },
    });

    vi.advanceTimersByTime(20 * MINUTE);
    rerender({ minutes: 30 });
    vi.advanceTimersByTime(9 * MINUTE);
    expect(onIdle).not.toHaveBeenCalled();

    vi.advanceTimersByTime(MINUTE);
    expect(onIdle).toHaveBeenCalledOnce();
});
