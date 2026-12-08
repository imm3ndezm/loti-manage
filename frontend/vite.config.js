import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Un solo dominio: /api va a Laravel (php artisan serve) y el resto a React.
const proxy = { "/api": "http://127.0.0.1:8000" };

// El servidor de producción debe enviar estas mismas cabeceras con las pantallas (fase 6).
const securityHeaders = {
    "Content-Security-Policy": [
        "default-src 'self'",
        // Sonner agrega sus estilos en línea.
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data:",
        "font-src 'self' data:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
    ].join("; "),
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
};

export default defineConfig({
    plugins: [react(), tailwindcss()],
    resolve: {
        alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    // Puertos fijos: Laravel solo acepta la sesión desde SANCTUM_STATEFUL_DOMAINS (backend/.env).
    server: { host: "localhost", port: 5173, strictPort: true, proxy },
    preview: { host: "localhost", port: 4173, strictPort: true, proxy, headers: securityHeaders },
    test: {
        environment: "jsdom",
        include: ["src/**/*.test.{js,jsx}"],
        setupFiles: ["src/test/setup.js"],
        globals: true,
        restoreMocks: true,
    },
});
