import { useQuery } from "@tanstack/react-query";
import { Download, Share2 } from "lucide-react";
import Button from "@/components/ui/Button";
import { toast } from "@/lib/toast";
import { collectionKeys, getReceipt } from "@/modules/collection/api";

function download(file) {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    // Se libera después: algunos celulares empiezan la descarga un momento más tarde.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Comparte el recibo por WhatsApp u otra app, o lo descarga si el navegador no puede compartir archivos.
 *
 * El PDF se pide al mostrar los botones: el navegador solo deja compartir justo al tocar, sin esperas.
 */
export default function ReceiptActions({ payment }) {
    const query = useQuery({
        queryKey: collectionKeys.receipt(payment.id),
        queryFn: () => getReceipt(payment.id),
        staleTime: 5 * 60_000,
    });

    if (query.isError && !query.data) {
        return (
            <div className="space-y-2">
                <p role="alert" className="text-base text-red-700">
                    El pago está guardado, pero no se pudo preparar el recibo.
                </p>
                <Button variant="secondary" className="w-full" onClick={() => query.refetch()}>
                    Reintentar
                </Button>
            </div>
        );
    }

    const file =
        query.data &&
        new File([query.data], `recibo-${payment.lot.code}-${payment.id}.pdf`, { type: "application/pdf" });
    const canShare = Boolean(file && navigator.canShare?.({ files: [file] }));

    const share = async () => {
        try {
            await navigator.share({ files: [file] });
        } catch (error) {
            // AbortError: la persona cerró el menú de compartir.
            if (error.name !== "AbortError") {
                toast.error("No se pudo compartir", "Descargue el recibo y envíelo desde sus archivos.");
            }
        }
    };

    return (
        <div className="flex flex-col gap-2">
            {canShare && (
                <Button size="lg" icon={Share2} onClick={share}>
                    Compartir PDF por WhatsApp
                </Button>
            )}
            <Button
                size="lg"
                variant={canShare ? "secondary" : "primary"}
                icon={Download}
                loading={!file}
                onClick={() => download(file)}
            >
                {file ? "Descargar recibo" : "Preparando recibo"}
            </Button>
        </div>
    );
}
