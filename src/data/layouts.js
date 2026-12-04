export const layoutTypes = ["section", "container", "row", "column", "grid"];

export function isLayout(block) {
    return layoutTypes.includes(block?.type);
}

export const layoutOptions = {
    display: ["flex", "grid"],
    flexDirection: ["row", "column", "row-reverse", "column-reverse"],
    alignItems: ["stretch", "flex-start", "center", "flex-end", "baseline"],
    justifyContent: ["flex-start", "center", "flex-end", "space-between", "space-around", "space-evenly"],
    justifyItems: ["stretch", "start", "center", "end"],
    flexWrap: ["wrap", "nowrap", "wrap-reverse"],
};

export function getLayout(block) {
    const values = block.properties?.layout ?? {};
    const defaults = {
        display: block.type === "grid" ? "grid" : "flex",
        flexDirection: block.type === "row" ? "row" : "column",
        alignItems: "stretch",
        justifyContent: "flex-start",
        justifyItems: "stretch",
        flexWrap: block.type === "row" ? "wrap" : "nowrap",
    };
    return {
        ...Object.fromEntries(Object.entries(layoutOptions).map(([key, options]) => [
            key, options.includes(values[key]) ? values[key] : defaults[key],
        ])),
        gap: clamp(values.gap, 0, 96, 16),
        columns: Math.round(clamp(values.columns, 1, 12, 3)),
    };
}

function clamp(value, min, max, fallback) {
    const number = typeof value === "number" ? value : Number.NaN;
    return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

export function getLayoutStyle(block) {
    const { display, columns, flexDirection, flexWrap, justifyItems, ...shared } = getLayout(block);
    return display === "grid"
        ? {
            ...shared,
            display,
            justifyItems,
            gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, max(8rem, (100% - ${shared.gap * (columns - 1)}px) / ${columns})), 1fr))`,
        }
        : { ...shared, display, flexDirection, flexWrap };
}
