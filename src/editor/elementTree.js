import { isLayout } from "../data/layouts.js";

export function findElement(blocks, id, parentId = null) {
    for (const [index, block] of blocks.entries()) {
        if (block.id === id) return { block, parentId, index, siblings: blocks };
        const found = findElement(block.children ?? [], id, block.id);
        if (found) return found;
    }
}

export function updateElement(blocks, id, update) {
    return mapBranch(blocks, id, (siblings, index) => {
        const updated = update(siblings[index]);
        if (updated === siblings[index]) return siblings;
        const next = [...siblings];
        next[index] = updated;
        return next;
    });
}

function mapBranch(blocks, id, update) {
    for (const [index, block] of blocks.entries()) {
        if (block.id === id) return update(blocks, index);
        if (!block.children) continue;
        const children = mapBranch(block.children, id, update);
        if (children !== block.children) {
            const next = [...blocks];
            next[index] = { ...block, children };
            return next;
        }
    }
    return blocks;
}

export function deleteElement(blocks, id) {
    return mapBranch(blocks, id, (siblings, index) => [
        ...siblings.slice(0, index), ...siblings.slice(index + 1),
    ]);
}

function insertBefore(blocks, element, beforeId) {
    const index = beforeId == null ? blocks.length : blocks.findIndex(block => block.id === beforeId);
    if (index < 0) return blocks;
    return [...blocks.slice(0, index), element, ...blocks.slice(index)];
}

export function insertElement(blocks, element, { parentId = null, beforeId = null } = {}) {
    if (parentId === null) return insertBefore(blocks, element, beforeId);
    const parent = findElement(blocks, parentId)?.block;
    if (!isLayout(parent)) return blocks;
    const children = parent.children ?? [];
    const next = insertBefore(children, element, beforeId);
    if (next === children) return blocks;
    return updateElement(blocks, parentId, block => ({ ...block, children: next }));
}

export function canMoveElement(blocks, id, { parentId = null, beforeId = null }) {
    const source = findElement(blocks, id);
    if (!source || id === parentId || id === beforeId) return false;
    if (parentId !== null && findElement(source.block.children ?? [], parentId)) return false;
    const parent = parentId === null ? null : findElement(blocks, parentId)?.block;
    if (parentId !== null && !isLayout(parent)) return false;
    const siblings = parent ? parent.children ?? [] : blocks;
    return beforeId === null || siblings.some(block => block.id === beforeId);
}

export function moveElement(blocks, id, destination) {
    if (!canMoveElement(blocks, id, destination)) return blocks;
    const { block } = findElement(blocks, id);
    const remaining = deleteElement(blocks, id);
    const moved = insertElement(remaining, block, destination);
    return moved === remaining ? blocks : moved;
}

export function duplicateElement(blocks, id, copy) {
    const source = findElement(blocks, id);
    if (!source) return blocks;
    return insertElement(blocks, copy, {
        parentId: source.parentId,
        beforeId: source.siblings[source.index + 1]?.id ?? null,
    });
}
