import "@fontsource-variable/inter";
import { QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import AppToaster from "@/components/layout/AppToaster";
import { AuthProvider } from "@/context/AuthContext";
import { createQueryClient } from "@/lib/queryClient";
import AppRoutes from "@/routes";
import "@/app.css";

const queryClient = createQueryClient();

createRoot(document.getElementById("app")).render(
    <StrictMode>
        <MotionConfig reducedMotion="user">
            <QueryClientProvider client={queryClient}>
                <BrowserRouter>
                    <AuthProvider>
                        <AppRoutes />
                    </AuthProvider>
                </BrowserRouter>
            </QueryClientProvider>
            <AppToaster />
        </MotionConfig>
    </StrictMode>,
);
