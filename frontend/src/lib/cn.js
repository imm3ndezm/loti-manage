/** Une clases y descarta las vacías. */
export const cn = (...classes) => classes.filter(Boolean).join(" ");
