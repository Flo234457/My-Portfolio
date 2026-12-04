import { animationFields, backgroundFields, isBackgroundSource, normalizeEffect } from "../data/visualEffects";
import { PropertySection } from "./PropertySection";

const fieldClass = "w-full rounded-md border border-text/25 bg-white p-2 text-sm";

function EffectFields({ fields, keys, values, onChange }) {
    return keys.map(key => {
        const field = fields[key];
        const value = values[key];
        const invalidSource = key === "source" && Boolean(value.trim()) && !isBackgroundSource(value);
        return (
            <label key={key} className="block space-y-1">
                <span className="text-sm font-medium">{field.label}{field.min != null && ` · ${value}`}</span>
                {field.choices ? (
                    <select className={fieldClass} value={value} onChange={event => onChange(key, event.target.value)}>
                        {Object.entries(field.choices).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                    </select>
                ) : (
                    <input
                        type={field.type ?? "range"}
                        className={field.min != null ? "w-full accent-text" : fieldClass}
                        value={value}
                        min={field.min}
                        max={field.max}
                        step={field.step}
                        placeholder={key === "source" ? "https://example.com/image.jpg" : undefined}
                        aria-invalid={invalidSource || undefined}
                        onChange={event => onChange(key, field.min != null ? event.target.valueAsNumber : event.target.value)}
                    />
                )}
                {invalidSource && <span className="block text-xs text-red-800">Use an HTTP(S) URL or a path starting with /.</span>}
            </label>
        );
    });
}

export function BackgroundControls({ settings, onChange, onChooseMedia }) {
    const values = normalizeEffect(backgroundFields, settings);
    const keys = ["type"];
    if (values.type !== "default") {
        keys.push("color");
        if (values.type === "gradient") keys.push("endColor", "angle");
        if (values.type === "image" || values.type === "gif") keys.push("source", "position", "size", "repeat");
        keys.push("overlay", "overlayOpacity");
    }

    return (
        <PropertySection title="Background">
            <button type="button" className="rounded border border-text/25 px-2 py-1.5 text-xs hover:bg-primary/60" onClick={onChooseMedia}>
                Choose from Media Library
            </button>
            {settings?.mediaId && (
                <div className="flex items-center justify-between gap-1 text-xs text-secondary">
                    <span>Library background</span>
                    <button type="button" className="rounded px-1 py-1 underline hover:bg-primary/60" onClick={() => onChange("type", "default")}>Remove</button>
                </div>
            )}
            <EffectFields fields={backgroundFields} keys={keys} values={values} onChange={onChange} />
        </PropertySection>
    );
}

export function AnimationControls({ settings, onChange, onReplay, hidden }) {
    const values = normalizeEffect(animationFields, settings);
    return (
        <PropertySection title="Animation">
            <EffectFields
                fields={animationFields}
                keys={values.preset === "none" ? ["preset"] : Object.keys(animationFields)}
                values={values}
                onChange={onChange}
            />
            {values.preset !== "none" && (
                <button type="button" className="rounded border border-text/25 px-2 py-1 text-sm hover:bg-primary/60 disabled:opacity-40"
                    disabled={hidden} onClick={onReplay}>
                    Replay animation
                </button>
            )}
        </PropertySection>
    );
}
