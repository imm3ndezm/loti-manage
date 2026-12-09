/** Descarga un archivo que ya está en memoria, como un recibo o un reporte. */
export function saveFile(file, name = file.name) {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    // Se libera después: algunos celulares empiezan la descarga un momento más tarde.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
