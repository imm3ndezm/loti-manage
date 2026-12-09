import { useIsDesktop } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/cn";

/**
 * Tabla en computadora, lista de tarjetas en celular.
 *
 * columns: [{ key, header, render(row), align: "right", primary }]. La columna "primary" es el título
 * de la tarjeta. actions(row) va al final de la fila o arriba a la derecha en la tarjeta.
 */
export default function Table({ caption, columns, rows, rowKey = (row) => row.id, actions }) {
    const isDesktop = useIsDesktop();
    const cell = (column, row) => (column.render ? column.render(row) : row[column.key]);

    if (!isDesktop) {
        const primary = columns.find((column) => column.primary) ?? columns[0];

        return (
            <ul aria-label={caption} className="space-y-2">
                {rows.map((row) => (
                    <li key={rowKey(row)} className="rounded-md border border-cool-steel-200 bg-white p-4">
                        <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 text-base font-medium">{cell(primary, row)}</div>
                            {actions && <div className="-mt-2 -mr-2">{actions(row)}</div>}
                        </div>
                        <dl className="mt-2 space-y-1.5">
                            {columns
                                .filter((column) => column !== primary)
                                .map((column) => (
                                    <div key={column.key} className="flex items-center justify-between gap-4 text-sm">
                                        <dt className="text-cool-steel-600">{column.header}</dt>
                                        <dd className="text-right">{cell(column, row)}</dd>
                                    </div>
                                ))}
                        </dl>
                    </li>
                ))}
            </ul>
        );
    }

    return (
        // relative: el texto sr-only de la tabla no se sale del contenedor con scroll.
        <div className="relative overflow-x-auto rounded-md border border-cool-steel-200 bg-white">
            <table className="w-full text-sm">
                <caption className="sr-only">{caption}</caption>
                <thead className="bg-cool-steel-50 text-xs font-medium text-cool-steel-600 uppercase">
                    <tr>
                        {columns.map((column) => (
                            <th
                                key={column.key}
                                scope="col"
                                className={cn(
                                    "px-4 py-2.5 font-medium",
                                    column.align === "right" ? "text-right" : "text-left",
                                )}
                            >
                                {column.header}
                            </th>
                        ))}
                        {actions && (
                            <th scope="col" className="w-14">
                                <span className="sr-only">Acciones</span>
                            </th>
                        )}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row) => (
                        <tr key={rowKey(row)} className="border-t border-cool-steel-200 hover:bg-cool-steel-50">
                            {columns.map((column) => (
                                <td
                                    key={column.key}
                                    className={cn("px-4 py-2", column.align === "right" && "text-right tabular-nums")}
                                >
                                    {cell(column, row)}
                                </td>
                            ))}
                            {actions && <td className="px-2 py-1 text-right">{actions(row)}</td>}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
