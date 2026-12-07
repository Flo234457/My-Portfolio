import { useState } from "react";
import { isLayout } from "../data/layouts";
import { canUseScreenWidth, getImageWidthMode } from "../data/imageWidth";
import { devices, isHiddenAt } from "../data/responsive";
import { ElementStyleControls } from "./ElementStyleControls";
import { LayoutControls } from "./LayoutControls";
import { PropertySection } from "./PropertySection";
import { ImageSourceField } from "./ImageSourceField";
import { AnimationControls, BackgroundControls } from "./VisualEffectControls";
import { SkillsControls } from "./SkillsControls";

const contentLabels = {
    heading: "Heading text",
    paragraph: "Paragraph text",
    button: "Button label",
    image: "Alt text",
    skills: "Section title",
};

const fieldClass = "w-full rounded-md border border-text/25 bg-white p-2 text-sm";
const actionClass = "min-h-11 rounded-md border border-text/25 px-2 text-sm font-medium hover:bg-primary/60 disabled:opacity-40";
export function PropertiesPanel({
    block, parentId, pages, onChange, onStyleChange, onLayoutChange, onDelete, onDuplicate, onMove, canMoveUp, canMoveDown,
    device, onDeviceChange, onVisibilityChange, onAnimationChange, onReplay, onBackgroundChange, onChooseMedia,
}) {
    const [scope, setScope] = useState("base");
    const contentLabel = contentLabels[block?.type];
    return (
        <aside
            aria-labelledby="editor-properties-title"
            tabIndex={0}
            className="min-h-0 flex-1 overflow-auto overscroll-contain p-4 focus-visible:outline-offset-[-4px]"
        >
            <h2 id="editor-properties-title" className="font-semibold">Properties</h2>
            {block ? (
                <div className="mt-4 space-y-4">
                    <PropertySection title="Content" initiallyOpen>
                        {block.type === "spacer" && <p className="text-xs text-secondary">Set spacer height in Layout.</p>}
                        {contentLabel && <label className="block space-y-1">
                            <span className="text-sm font-medium">{contentLabel}</span>
                            {block.type === "paragraph" ? (
                                <>
                                    <textarea
                                        aria-describedby="paragraph-format-help"
                                        className={fieldClass}
                                        rows={5}
                                        value={block.content}
                                        onChange={event => onChange({ content: event.target.value })}
                                    />
                                    <span id="paragraph-format-help" className="block text-xs text-secondary">
                                        Press Enter for a new line. Start a line with a dash and a space to add a bullet.
                                    </span>
                                </>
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
                            <>
                                <ImageSourceField
                                    source={block.properties?.src}
                                    mediaId={block.properties?.mediaId}
                                    onChooseMedia={onChooseMedia}
                                    onChange={src => onChange({ properties: { src, mediaId: null } })}
                                />
                                <label className="block space-y-1">
                                    <span className="text-sm font-medium">Image width</span>
                                    <select className={fieldClass} value={getImageWidthMode(block, parentId)}
                                        onChange={event => onChange({ properties: { imageWidth: event.target.value } })}>
                                        <option value="default">Default</option>
                                        <option value="container">Full content width</option>
                                        {canUseScreenWidth(block.id, parentId) && <option value="screen">Full screen width</option>}
                                    </select>
                                </label>
                            </>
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
                    {block.type === "skills" && <SkillsControls block={block} pages={pages} onChange={onChange} />}
                    <PropertySection title="Responsive">
                        <label className="block space-y-1">
                            <span className="text-sm font-medium">Style scope</span>
                            <select className={fieldClass} value={scope} onChange={event => {
                                const next = event.target.value;
                                setScope(next);
                                if (next !== "base") onDeviceChange(next);
                            }}>
                                <option value="base">Base styles</option>
                                {devices.map(preset => <option key={preset.id} value={preset.id}>{preset.label} overrides</option>)}
                            </select>
                        </label>
                        {devices.map(preset => (
                            <label key={preset.id} className="flex items-center gap-2 text-sm">
                                <input type="checkbox" checked={isHiddenAt(block, preset.id)} onChange={event => onVisibilityChange(preset.id, event.target.checked)} />
                                Hide on {preset.label.toLowerCase()}
                            </label>
                        ))}
                    </PropertySection>
                    <ElementStyleControls
                        block={block}
                        onStyleChange={onStyleChange}
                        layoutControls={isLayout(block) && <LayoutControls block={block} onChange={onLayoutChange} />}
                        scope={scope}
                    />
                    {isLayout(block) && <BackgroundControls settings={block.properties?.background} onChange={onBackgroundChange} onChooseMedia={onChooseMedia} />}
                    <AnimationControls settings={block.properties?.animation} onChange={onAnimationChange} onReplay={onReplay} hidden={isHiddenAt(block, device)} />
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
