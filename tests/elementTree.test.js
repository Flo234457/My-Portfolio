import assert from "node:assert/strict";
import test from "node:test";
import { copyElement } from "../src/editor/elements.js";
import { deleteElement, duplicateElement, findElement, insertElement, moveElement, updateElement } from "../src/editor/elementTree.js";

const heading = Object.freeze({ id: 1, type: "heading", content: "Original", properties: Object.freeze({ style: Object.freeze({ fontSize: 24 }) }) });
const grid = Object.freeze({ id: "grid", type: "grid", children: Object.freeze([]) });
const section = Object.freeze({ id: "section", type: "section", children: Object.freeze([heading, grid]) });
const tree = Object.freeze([section]);

test("inserts into nested containers and accepts flat legacy blocks", () => {
    const added = { id: 2, type: "paragraph" };
    const result = insertElement(tree, added, { parentId: "grid" });
    assert.equal(findElement(result, 2).parentId, "grid");
    assert.equal(findElement(result, 1).block, heading);
    assert.equal(grid.children.length, 0);
    assert.deepEqual(insertElement([heading], added, { beforeId: 1 }), [added, heading]);
    assert.equal(insertElement(tree, added, { parentId: 1 }), tree);
});

test("moves between parents and reorders siblings while retaining styles and IDs", () => {
    const nested = moveElement(tree, 1, { parentId: "grid" });
    assert.equal(findElement(nested, 1).block, heading);
    assert.equal(findElement(nested, 1).parentId, "grid");
    const reordered = moveElement(tree, "grid", { parentId: "section", beforeId: 1 });
    assert.deepEqual(reordered[0].children.map(block => block.id), ["grid", 1]);
    assert.equal(moveElement(tree, "section", { parentId: "grid" }), tree);
    assert.equal(moveElement(tree, "grid", { parentId: "grid" }), tree);
    assert.equal(moveElement(tree, 1, { parentId: "grid", beforeId: "missing" }), tree);
});

test("deletes nested branches and edits nested leaves immutably", () => {
    assert.equal(findElement(deleteElement(tree, "section"), 1), undefined);
    assert.deepEqual(deleteElement(tree, 1)[0].children, [grid]);
    assert.equal(deleteElement(tree, "missing"), tree);
    const updated = updateElement(tree, 1, block => ({ ...block, content: "Draft" }));
    assert.equal(findElement(updated, 1).block.content, "Draft");
    assert.equal(heading.content, "Original");
    assert.equal(findElement(updated, "grid").block, grid);
});

test("duplicates a whole nested branch with fresh IDs and independent style objects", () => {
    const copy = copyElement(section);
    const result = duplicateElement(tree, "section", copy);
    assert.equal(result[1], copy);
    assert.equal(new Set([section.id, heading.id, grid.id, copy.id, ...copy.children.map(block => block.id)]).size, 6);
    assert.deepEqual(copy.children[0].properties.style, heading.properties.style);
    assert.notEqual(copy.children[0].properties.style, heading.properties.style);
});
