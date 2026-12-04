import { getLayout, layoutOptions } from "../data/layouts";

const fieldClass = "w-full rounded-md border border-text/25 bg-white p-2 text-sm";
const labels = {
    display: "Layout mode",
    flexDirection: "Direction",
    alignItems: "Alignment",
    justifyContent: "Justification",
    justifyItems: "Item justification",
    flexWrap: "Wrapping",
};

export function LayoutControls({ block, onChange }) {
    const values = getLayout(block);
    const options = Object.entries(layoutOptions).filter(([key]) => (
        values.display === "flex" ? key !== "justifyItems" : !["flexDirection", "flexWrap", "justifyContent"].includes(key)
    ));

    return (
        <div className="space-y-3">
            {options.map(([key, choices]) => (
                <label key={key} className="block space-y-1">
                    <span className="text-sm font-medium">{labels[key]}</span>
                    <select className={fieldClass} value={values[key]} onChange={event => onChange(key, event.target.value)}>
                        {choices.map(choice => <option key={choice}>{choice}</option>)}
                    </select>
                </label>
            ))}
            <label className="block space-y-1">
                <span className="text-sm font-medium">Gap (px)</span>
                <input type="range" min="0" max="96" className="w-full accent-text" value={values.gap} onChange={event => onChange("gap", event.target.valueAsNumber)} />
                <span className="block text-xs text-secondary">{values.gap} px</span>
            </label>
            {values.display === "grid" && (
                <label className="block space-y-1">
                    <span className="text-sm font-medium">Maximum grid columns</span>
                    <select className={fieldClass} value={values.columns} onChange={event => onChange("columns", Number(event.target.value))}>
                        {Array.from({ length: 12 }, (_, index) => <option key={index + 1}>{index + 1}</option>)}
                    </select>
                </label>
            )}
        </div>
    );
}
