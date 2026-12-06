import { useState } from "react";
import { styleSections } from "../data/elementStyles";
import { PropertySection } from "./PropertySection";

const fieldClass = "w-full rounded-md border border-text/25 bg-white px-2 py-1.5 text-sm";
const textTypes = new Set(["heading", "paragraph", "button"]);

export function StyleField({ field, value, onChange }) {
    const [numberInput, setNumberInput] = useState(null);
    const isDefault = value === undefined;
    const type = field.type ?? "number";

    return (
        <div className="flex items-end gap-1">
            <label className="block min-w-0 flex-1 space-y-1">
                <span className="text-xs font-medium">
                    {field.label}
                    {type === "range" && ` · ${value ?? field.initial}`}
                </span>
                {field.options ? (
                    <select className={fieldClass} value={value ?? ""} onChange={event => onChange(event.target.value)}>
                        <option value="">Default</option>
                        {field.options.map(option => <option key={option} value={option}>{option}</option>)}
                    </select>
                ) : (
                    <input
                        type={type}
                        className={type === "range" ? "block h-8 w-full accent-text" : fieldClass}
                        min={field.min}
                        max={field.max}
                        step={field.step}
                        placeholder={type === "number" ? field.initial ?? "Default" : undefined}
                        value={type === "number" ? numberInput ?? value ?? "" : value ?? field.initial}
                        onChange={event => {
                            const input = event.target.value;
                            if (type === "number") setNumberInput(input);
                            onChange(input);
                        }}
                        onBlur={() => setNumberInput(null)}
                    />
                )}
            </label>
            <button
                type="button"
                aria-label={`Reset ${field.label}`}
                className="min-h-8 rounded px-1 text-xs text-secondary hover:bg-primary/60 disabled:opacity-40"
                disabled={isDefault}
                onClick={() => {
                    setNumberInput(null);
                    onChange(undefined);
                }}
            >
                Reset
            </button>
        </div>
    );
}

export function ElementStyleControls({ block, onStyleChange, layoutControls, scope }) {
    const styles = scope === "base" ? block.properties?.style : block.properties?.responsive?.[scope]?.style;
    return Object.entries(styleSections).map(([section, fields]) => {
        if (section === "Typography" && !textTypes.has(block.type)) return null;

        return (
            <PropertySection key={section} title={section}>
                {section === "Layout" && scope === "base" && layoutControls}
                {Object.entries(fields).map(([key, field]) => (
                    <StyleField
                        key={`${scope}-${key}`}
                        field={key === "height" && block.type === "spacer"
                            ? { ...field, initial: block.properties?.height || 32 }
                            : field}
                        value={styles?.[key]}
                        onChange={value => onStyleChange(key, value, scope)}
                    />
                ))}
            </PropertySection>
        );
    });
}
