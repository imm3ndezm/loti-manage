import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react";
import { AnimatePresence, motion } from "motion/react";
import { fade, rise } from "@/lib/motion";

/**
 * Con dismissible=false solo se cierra con sus botones (no con Escape ni tocando fuera).
 *
 * Al abrir, el foco va al elemento que tenga "data-autofocus".
 */
export default function Modal({ open, onClose, title, children, dismissible = true }) {
    return (
        <AnimatePresence>
            {open && (
                <Dialog static open onClose={dismissible ? onClose : () => {}} className="relative z-40">
                    <motion.div {...fade} className="fixed inset-0 bg-cool-steel-900/40" aria-hidden="true" />
                    <div className="fixed inset-0 overflow-y-auto">
                        <div className="flex min-h-full items-center justify-center p-4">
                            <DialogPanel
                                as={motion.div}
                                {...rise}
                                className="w-full max-w-md rounded-md border border-cool-steel-200 bg-white p-4 shadow-sm sm:p-6"
                            >
                                <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
                                <div className="mt-4">{children}</div>
                            </DialogPanel>
                        </div>
                    </div>
                </Dialog>
            )}
        </AnimatePresence>
    );
}
