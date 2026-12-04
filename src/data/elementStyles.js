const fontFamilies = {
    "System sans": "system-ui, sans-serif",
    Georgia: "Georgia, serif",
    "Times New Roman": '"Times New Roman", serif',
    "Courier New": '"Courier New", monospace',
};

const shadows = {
    None: "none",
    Soft: "0 2px 6px rgb(23 61 74 / 15%)",
    Medium: "0 6px 16px rgb(23 61 74 / 20%)",
    Deep: "0 12px 28px rgb(23 61 74 / 25%)",
};

export const styleSections = {
    Typography: {
        fontFamily: { label: "Font family", options: Object.keys(fontFamilies) },
        fontSize: { label: "Font size (px)", min: 8, max: 160 },
        fontWeight: { label: "Font weight", options: ["300", "400", "500", "600", "700", "800", "900"] },
        color: { label: "Text colour", type: "color", initial: "#173d4a" },
        textAlign: { label: "Text alignment", options: ["left", "center", "right", "justify"] },
        lineHeight: { label: "Line height", min: 0.8, max: 4, step: 0.1 },
        letterSpacing: { label: "Letter spacing (px)", min: -5, max: 20, step: 0.1 },
    },
    Appearance: {
        backgroundColor: { label: "Background colour", type: "color", initial: "#fffaf3" },
        opacity: { label: "Opacity (%)", type: "range", min: 0, max: 100, initial: 100 },
        borderColor: { label: "Border colour", type: "color", initial: "#173d4a" },
        borderWidth: { label: "Border width (px)", min: 0, max: 32 },
        borderStyle: { label: "Border style", options: ["none", "solid", "dashed", "dotted", "double"] },
        borderRadius: { label: "Border radius (px)", min: 0, max: 256 },
        boxShadow: { label: "Box shadow", options: Object.keys(shadows) },
    },
    Layout: {
        margin: { label: "Margin (px)", min: 0, max: 256 },
        padding: { label: "Padding (px)", min: 0, max: 256 },
        width: { label: "Width (px)", min: 0, max: 2400 },
        height: { label: "Height (px)", min: 0, max: 2400 },
        minWidth: { label: "Minimum width (px)", min: 0, max: 2400 },
        maxWidth: { label: "Maximum width (px)", min: 0, max: 2400 },
    },
};

const fields = Object.assign({}, ...Object.values(styleSections));
const widthKeys = new Set(["width", "minWidth", "maxWidth"]);

export function normalizeStyleValue(key, value) {
    if (!Object.hasOwn(fields, key) || value == null || value === "") return undefined;
    const field = fields[key];
    if (field.options) return field.options.includes(value) ? value : undefined;
    if (field.type === "color") {
        return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : undefined;
    }
    if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return undefined;
    const number = Number(value);
    if (!Number.isFinite(number)) return undefined;
    return Math.max(field.min, Math.min(field.max, number));
}

export function getElementStyle(block, breakpoint) {
    const style = {};
    const layers = [block.properties?.style, block.properties?.responsive?.[breakpoint]?.style];
    for (const [key, rawValue] of layers.flatMap(layer => Object.entries(layer ?? {}))) {
        const value = normalizeStyleValue(key, rawValue);
        if (value === undefined) continue;

        if (widthKeys.has(key)) {
            style[key] = `min(${value}px, 100%)`;
        } else if (key === "fontFamily") {
            style[key] = fontFamilies[value];
        } else if (key === "boxShadow") {
            style[key] = shadows[value];
        } else if (key === "opacity") {
            style[key] = value / 100;
        } else {
            style[key] = value;
        }
    }

    if (block.type === "button" && style.textAlign) {
        style.justifyContent = { left: "flex-start", center: "center", right: "flex-end", justify: "space-between" }[style.textAlign];
    }
    return style;
}
