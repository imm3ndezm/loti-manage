import { cn } from "@/lib/cn";

export default function Skeleton({ className }) {
    return <div aria-hidden="true" className={cn("animate-pulse rounded-sm bg-cool-steel-100", className)} />;
}
