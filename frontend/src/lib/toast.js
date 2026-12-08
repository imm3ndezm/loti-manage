import { toast as sonner } from "sonner";

// La app usa siempre esta envoltura, nunca "sonner" directo.
export const toast = {
    success: (title, description) => sonner.success(title, { description }),
    error: (title, description) => sonner.error(title, { description }),
    warning: (title, description) => sonner.warning(title, { description }),
    info: (title, description) => sonner.info(title, { description }),
};
