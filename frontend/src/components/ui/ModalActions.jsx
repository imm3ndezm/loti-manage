/** Botones al pie de un modal: en celular, apilados y con el principal arriba. */
export default function ModalActions({ children }) {
    return <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{children}</div>;
}
