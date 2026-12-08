import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as authApi from "@/modules/auth/api";
import { makeCollector, makeUser, renderApp } from "@/test/render";
import { setDesktop } from "@/test/setup";

vi.mock("@/modules/auth/api");

const menuLabels = async () => {
    const menu = await screen.findByRole("navigation", { name: "Menú principal" });

    return within(menu)
        .getAllByRole("link")
        .map((link) => link.textContent);
};

const signIn = (user) => authApi.getCurrentUser.mockResolvedValue(user);

describe("menú por rol", () => {
    it("el administrador ve todo, menos la ruta del cobrador", async () => {
        signIn(makeUser());
        renderApp();

        const labels = await menuLabels();
        expect(labels).toEqual(expect.arrayContaining(["Panel", "Usuarios", "Auditoría", "Configuración"]));
        expect(labels).not.toContain("Mi ruta");
    });

    it("el supervisor no ve usuarios, auditoría ni configuración", async () => {
        signIn(makeUser({ role: "supervisor" }));
        renderApp();

        const labels = await menuLabels();
        expect(labels).toEqual(expect.arrayContaining(["Panel", "Reportes", "Pagos"]));
        ["Usuarios", "Auditoría", "Configuración"].forEach((label) => expect(labels).not.toContain(label));
    });

    it("el cobrador ve solo sus cuatro pantallas, también en el celular", async () => {
        setDesktop(false);
        signIn(makeCollector());
        renderApp();

        expect(await menuLabels()).toEqual(["Buscar lote", "Mi ruta", "Cobros de hoy", "Perfil"]);
        expect(screen.queryByRole("button", { name: "Más" })).not.toBeInTheDocument();
    });

    it("en el celular, el administrador abre el resto con Más", async () => {
        setDesktop(false);
        signIn(makeUser());
        renderApp();

        expect(await menuLabels()).toEqual(["Inicio", "Lotes", "Pagos", "Alertas"]);
        await userEvent.click(screen.getByRole("button", { name: "Más" }));

        expect(await screen.findByRole("link", { name: "Usuarios" })).toBeInTheDocument();
    });
});

describe("rutas protegidas", () => {
    it("sin sesión manda al login", async () => {
        signIn(null);
        renderApp("/users");

        expect(await screen.findByRole("heading", { name: "Iniciar sesión" })).toBeInTheDocument();
    });

    it.each(["/users", "/settings", "/audit", "/reports"])("el cobrador no puede abrir %s", async (path) => {
        signIn(makeCollector());
        renderApp(path);

        expect(await screen.findByText("No tiene permiso para ver esta pantalla.")).toBeInTheDocument();
    });

    it("exige los dos pasos a administrador y supervisor", async () => {
        signIn(makeUser({ two_factor_enabled: false }));
        renderApp("/users");

        expect(await screen.findByRole("heading", { name: "Active la verificación en dos pasos" })).toBeInTheDocument();
        expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    });

    it("exige cambiar la contraseña temporal", async () => {
        signIn(makeCollector({ must_change_password: true }));
        renderApp("/collect");

        expect(await screen.findByRole("heading", { name: "Cambie su contraseña" })).toBeInTheDocument();
    });

    it("avisa y manda al login cuando la sesión deja de ser válida", async () => {
        signIn(makeCollector());
        renderApp("/collect");
        await screen.findByRole("navigation", { name: "Menú principal" });

        signIn(null);
        fireEvent(window, new Event("auth:expired"));

        expect(await screen.findByRole("heading", { name: "Iniciar sesión" })).toBeInTheDocument();
        expect(await screen.findByText("Su sesión expiró")).toBeInTheDocument();
    });
});

describe("OfflineBanner", () => {
    beforeEach(() => signIn(makeCollector()));

    it("avisa cuando se pierde la conexión", async () => {
        renderApp("/collect");
        await screen.findByRole("navigation", { name: "Menú principal" });

        const onLine = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
        fireEvent(window, new Event("offline"));
        expect(await screen.findByText(/Sin conexión/)).toBeInTheDocument();

        onLine.mockReturnValue(true);
        fireEvent(window, new Event("online"));
        await waitFor(() => expect(screen.queryByText(/Sin conexión/)).not.toBeInTheDocument());
    });
});
