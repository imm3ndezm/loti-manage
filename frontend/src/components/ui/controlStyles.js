import { cn } from "@/lib/cn";

/** Aspecto común de Input, Select y Combobox. 16px en celular evita el zoom automático del iPhone. */
export const controlStyles = (invalid) =>
    cn(
        "h-12 w-full rounded-sm border bg-white px-3 text-base text-cool-steel-900 lg:h-10 lg:text-sm",
        "placeholder:text-cool-steel-400",
        "focus:ring-2 focus:ring-pale-sky-500 focus:outline-none",
        "disabled:cursor-not-allowed disabled:bg-cool-steel-50 disabled:opacity-50",
        invalid ? "border-red-600" : "border-cool-steel-300",
    );

/** Lista flotante de Select, Combobox y Dropdown. */
export const floatingPanel =
    "z-50 max-h-72 overflow-auto rounded-md border border-cool-steel-200 bg-white p-1 shadow-sm outline-none " +
    "transition duration-150 ease-out data-closed:opacity-0";

export const floatingOption =
    "flex min-h-12 cursor-pointer items-center gap-2 rounded-sm px-3 py-2 text-base text-cool-steel-900 select-none " +
    "data-focus:bg-pale-sky-50 data-disabled:cursor-not-allowed data-disabled:opacity-50 lg:min-h-9 lg:text-sm";
