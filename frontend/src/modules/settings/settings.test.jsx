import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as authApi from "@/modules/auth/api";
import { getCompany } from "@/modules/company/api";
import * as settingsApi from "@/modules/settings/api";
import { httpError, makeUser, renderApp } from "@/test/render";

vi.mock("@/modules/auth/api");
vi.mock("@/modules/settings/api", () => ({
    SETTINGS_KEY: ["settings"],
    getSettings: vi.fn(),
    updateSettings: vi.fn(),
    uploadLogo: vi.fn(),
    deleteLogo: vi.fn(),
}));

const settings = {
    company_name: "LotiManage",
    bank_account: "",
    overdue_charges_for_cut_off: 2,
    unread_months_for_urgent_alert: 3,
    months_for_estimate: 3,
    idle_minutes: 120,
    logo_url: null,
};
const logo = new File(["png"], "logo.png", { type: "image/png" });

beforeEach(() => {
    vi.clearAllMocks();
    authApi.getCurrentUser.mockResolvedValue(makeUser());
    settingsApi.getSettings.mockResolvedValue(settings);
});

describe("configuración", () => {
    it("guarda solo los valores de su tarjeta", async () => {
        settingsApi.updateSettings.mockResolvedValue({ ...settings, idle_minutes: 60 });
        renderApp("/settings");

        const idle = await screen.findByLabelText("Minutos sin actividad para cerrar la sesión");
        await userEvent.clear(idle);
        await userEvent.type(idle, "60");
        await userEvent.click(within(idle.closest("form")).getByRole("button", { name: "Guardar" }));

        expect(await screen.findByText("Configuración guardada")).toBeInTheDocument();
        expect(settingsApi.updateSettings).toHaveBeenCalledWith({
            overdue_charges_for_cut_off: "2",
            unread_months_for_urgent_alert: "3",
            months_for_estimate: "3",
            idle_minutes: "60",
        });
    });

    it("sube el logo y actualiza el del menú", async () => {
        settingsApi.uploadLogo.mockResolvedValue({ ...settings, logo_url: "/api/company/logo?v=1" });
        renderApp("/settings");

        const input = await screen.findByLabelText("Archivo del logo");
        const calls = getCompany.mock.calls.length;
        await userEvent.upload(input, logo);

        expect(await screen.findByText("Logo guardado")).toBeInTheDocument();
        expect(settingsApi.uploadLogo.mock.calls[0][0]).toBe(logo);
        expect(screen.getByRole("button", { name: "Quitar logo" })).toBeInTheDocument();
        await waitFor(() => expect(getCompany.mock.calls.length).toBeGreaterThan(calls));
    });

    it("explica por qué no acepta un logo", async () => {
        settingsApi.uploadLogo.mockRejectedValue(
            httpError(422, { message: "El logo no puede pesar más de 1 MB.", errors: { logo: ["El logo no puede pesar más de 1 MB."] } }),
        );
        renderApp("/settings");

        await userEvent.upload(await screen.findByLabelText("Archivo del logo"), logo);

        expect(await screen.findByRole("alert")).toHaveTextContent("El logo no puede pesar más de 1 MB.");
    });

    it("el supervisor no la abre", async () => {
        authApi.getCurrentUser.mockResolvedValue(makeUser({ role: "supervisor" }));
        renderApp("/settings");

        expect(await screen.findByRole("main")).toBeInTheDocument();
        expect(settingsApi.getSettings).not.toHaveBeenCalled();
    });
});
