import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import IconButton from "@/components/ui/IconButton";
import { fade, slideUp } from "@/lib/motion";

/** Hoja inferior para el celular. */
export default function BottomSheet({ open, onClose, title, children }) {
    return (
        <AnimatePresence>
            {open && (
                <Dialog static open onClose={onClose} className="relative z-40">
                    <motion.div {...fade} className="fixed inset-0 bg-cool-steel-900/40" aria-hidden="true" />
                    <div className="fixed inset-x-0 bottom-0">
                        <DialogPanel
                            as={motion.div}
                            {...slideUp}
                            className="max-h-[80dvh] overflow-y-auto rounded-t-md border-t border-cool-steel-200 bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-sm"
                        >
                            <div className="mb-2 flex items-center justify-between">
                                <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
                                <IconButton icon={X} label="Cerrar" onClick={onClose} />
                            </div>
                            {children}
                        </DialogPanel>
                    </div>
                </Dialog>
            )}
        </AnimatePresence>
    );
}
