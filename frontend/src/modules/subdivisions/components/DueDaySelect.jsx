import Select from "@/components/ui/Select";

const OPTIONS = [
    { value: null, label: "Último día del mes" },
    ...Array.from({ length: 31 }, (_, index) => ({ value: index + 1, label: `Día ${index + 1}` })),
];

export const dueDayLabel = (day) => OPTIONS.find(({ value }) => value === day).label;

export default function DueDaySelect(props) {
    return <Select options={OPTIONS} {...props} />;
}
