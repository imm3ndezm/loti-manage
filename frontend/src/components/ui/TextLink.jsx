import { Link } from "react-router-dom";
import { cn } from "@/lib/cn";

export default function TextLink({ className, ...props }) {
    return (
        <Link
            className={cn(
                "rounded-sm font-medium text-pale-sky-700 hover:underline",
                "focus-visible:ring-2 focus-visible:ring-pale-sky-500 focus-visible:outline-none",
                className,
            )}
            {...props}
        />
    );
}
