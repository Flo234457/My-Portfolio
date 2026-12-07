import { isHomeIntroBlock } from "./profile.js";

export function canUseScreenWidth(blockId, parentId) {
    return parentId === null && !isHomeIntroBlock(blockId);
}

export function getImageWidthMode(block, parentId) {
    const mode = block.properties?.imageWidth;
    if (mode === "screen" && !canUseScreenWidth(block.id, parentId)) return "container";
    return mode === "screen" || mode === "container" ? mode : "default";
}
