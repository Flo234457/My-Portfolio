import { ElementStyleControls } from "./ElementStyleControls";
import { PropertySection } from "./PropertySection";

const contentLabels = {
    heading: "Heading text",
    paragraph: "Paragraph text",
    button: "Button label",
    image: "Alt text",
};

const fieldClass = "w-full rounded-md border border-text/25 bg-white p-2 text-sm";
const actionClass = "min-h-11 rounded-md border border-text/25 px-2 text-sm font-medium hover:bg-primary/60 disabled:opacity-40";
export function PropertiesPanel({ block, onChange, onStyleChange, onDelete, onDuplicate, onMove, canMoveUp, canMoveDown }) {
    const contentLabel = contentLabels[block?.type];
    return (
        <aside
            aria-labelledby="editor-properties-title"
            tabIndex={0}
            className="overflow-auto overscroll-contain border-t border-text/15 bg-cream p-4 focus-visible:outline-offset-[-4px] md:border-t-0 md:border-l"
        >
            <h2 id="editor-properties-title" className="font-semibold">Properties</h2>
            {block ? (
                <div className="mt-4 space-y-4">
                    <PropertySection title="Content" initiallyOpen>
                        {block.type === "spacer" && <p className="text-xs text-secondary">Set spacer height in Layout.</p>}
                        {contentLabel && <label className="block space-y-1">
                            <span className="text-sm font-medium">{contentLabel}</span>
                            {block.type === "paragraph" ? (
                                <textarea
                                    className={fieldClass}
                                    rows={5}
                                    value={block.content}
                                    onChange={event => onChange({ content: event.target.value })}
                                />
                            ) : (
                                <input
                                    className={fieldClass}
                                    value={block.content}
                                    onChange={event => onChange({ content: event.target.value })}
                                />
                            )}
                        </label>}
                        {block.type === "button" && (
                            <label className="block space-y-1">
                                <span className="text-sm font-medium">Link destination</span>
                                <input
                                    className={fieldClass}
                                    value={block.properties?.href ?? ""}
                                    onChange={event => onChange({ properties: { href: event.target.value } })}
                                />
                            </label>
                        )}
                        {block.type === "image" && (
                            <label className="block space-y-1">
                                <span className="text-sm font-medium">Image source</span>
                                <input
                                    className={fieldClass}
                                    value={block.properties?.src ?? ""}
                                    onChange={event => onChange({ properties: { src: event.target.value } })}
                                />
                            </label>
                        )}
                        {block.type === "divider" && (
                            <label className="block space-y-1">
                                <span className="text-sm font-medium">Thickness (px)</span>
                                <input
                                    type="number"
                                    min="1"
                                    className={fieldClass}
                                    value={block.properties?.thickness ?? 1}
                                    onChange={event => {
                                        const { value, valueAsNumber } = event.target;
                                        onChange({ properties: { thickness: value === "" ? "" : Math.max(1, valueAsNumber) } });
                                    }}
                                />
                            </label>
                        )}
                    </PropertySection>
                    <ElementStyleControls block={block} onStyleChange={onStyleChange} />
                    <div className="grid grid-cols-2 gap-2 border-t border-text/15 pt-4" aria-label="Element actions" role="group">
                        <button type="button" className={actionClass} disabled={!canMoveUp} onClick={() => onMove(-1)}>
                            Move up
                        </button>
                        <button type="button" className={actionClass} disabled={!canMoveDown} onClick={() => onMove(1)}>
                            Move down
                        </button>
                        <button type="button" className={actionClass} onClick={onDuplicate}>Duplicate</button>
                        <button type="button" className={actionClass} onClick={onDelete}>Delete</button>
                    </div>
                </div>
            ) : (
                <p className="mt-3 text-sm text-secondary">Select an element in the canvas to edit it.</p>
            )}
        </aside>
    );
}
