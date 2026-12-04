export const devices = [
    { id: "desktop", label: "Desktop", width: 1200 },
    { id: "tablet", label: "Tablet", width: 820 },
    { id: "mobile", label: "Mobile", width: 390 },
];

export function getBreakpoint(width) {
    if (width < 640) return "mobile";
    if (width < 1024) return "tablet";
    return "desktop";
}

export function isHiddenAt(block, breakpoint) {
    return block.properties?.responsive?.[breakpoint]?.hidden === true;
}
