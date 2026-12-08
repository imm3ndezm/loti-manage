import { Plus, Trash2 } from "lucide-react";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import IconButton from "@/components/ui/IconButton";
import Input from "@/components/ui/Input";
import { formatNumber } from "@/lib/format";
import { maskCode, maskInteger } from "@/lib/masks";
import { codeRange, followingBlock, totalLots } from "@/modules/subdivisions/blocks";

/** Manzanas y cantidad de lotes de cada una. "errors" son los del servidor: "blocks.0.count". */
export default function BlocksEditor({ code, blocks, onChange, errors }) {
    const set = (id, changes) => onChange(blocks.map((block) => (block.id === id ? { ...block, ...changes } : block)));

    return (
        <div className="space-y-3">
            {blocks.map((block, index) => {
                const range = codeRange(code, block);

                return (
                    <div
                        key={block.id}
                        role="group"
                        aria-label={`Manzana ${index + 1}`}
                        className="rounded-md border border-cool-steel-200 p-3"
                    >
                        <div className="grid grid-cols-3 gap-2">
                            <FormField label="Manzana" error={errors[`blocks.${index}.block`]}>
                                <Input
                                    value={block.block}
                                    autoComplete="off"
                                    onChange={(event) => set(block.id, { block: maskCode(event.target.value) })}
                                />
                            </FormField>
                            <FormField label="Lotes" error={errors[`blocks.${index}.count`]}>
                                <Input
                                    value={block.count}
                                    inputMode="numeric"
                                    autoComplete="off"
                                    onChange={(event) => set(block.id, { count: maskInteger(event.target.value) })}
                                />
                            </FormField>
                            <FormField label="Desde el n.º" error={errors[`blocks.${index}.first_number`]}>
                                <Input
                                    value={block.first_number}
                                    inputMode="numeric"
                                    autoComplete="off"
                                    onChange={(event) => set(block.id, { first_number: maskInteger(event.target.value) })}
                                />
                            </FormField>
                        </div>
                        <div className="mt-1 flex min-h-10 items-center justify-between gap-2">
                            <p className="text-sm text-cool-steel-600 tabular-nums">{range}</p>
                            {blocks.length > 1 && (
                                <IconButton
                                    icon={Trash2}
                                    label={`Quitar manzana ${block.block || index + 1}`}
                                    onClick={() => onChange(blocks.filter(({ id }) => id !== block.id))}
                                />
                            )}
                        </div>
                    </div>
                );
            })}
            {errors.blocks && (
                <p role="alert" className="text-sm text-red-700">
                    {errors.blocks}
                </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Button variant="secondary" icon={Plus} onClick={() => onChange([...blocks, followingBlock(blocks.at(-1))])}>
                    Agregar manzana
                </Button>
                <p className="text-sm font-medium tabular-nums">Total: {formatNumber(totalLots(blocks))} lotes</p>
            </div>
        </div>
    );
}
