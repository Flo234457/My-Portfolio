import assert from "node:assert/strict";
import test from "node:test";
import { createHistory, groupInterval, historyLimit, historyReducer } from "../src/editor/historyState.js";
import { getHistoryShortcut } from "../src/editor/useHistoryShortcuts.js";
import { createDraftWriter } from "../src/storage/ownerSiteStorage.js";
import { deleteElement, duplicateElement, insertElement, moveElement, updateElement } from "../src/editor/elementTree.js";
import { createPage, deletePage, duplicatePage, updatePageDetails } from "../src/editor/pageManagement.js";

const edit = (state, update, group, timestamp = 0) => historyReducer(state, { type: "edit", update, group, timestamp });
const step = (state, type) => historyReducer(state, { type });

test("groups edits to the same field until a pause, focus change, or different field", () => {
    let history = createHistory("original");
    history = edit(history, "a", "content", 100);
    history = edit(history, "ab", "content", 200);
    assert.deepEqual(history.past, ["original"]);

    history = edit(history, "abc", "content", 200 + groupInterval + 1);
    history = step(history, "endGroup");
    history = edit(history, "abcd", "content", 300 + groupInterval);
    history = edit(history, "styled", "font", 400 + groupInterval);
    history = edit(history, "styled again", "font", 450 + groupInterval);
    assert.deepEqual(history.past, ["original", "ab", "abc", "abcd"]);
    assert.equal(step(history, "undo").present, "abcd");
});

test("undo and redo restore snapshots, and a new edit discards the redo branch", () => {
    let history = createHistory(0);
    assert.equal(step(history, "undo"), history);
    assert.equal(step(history, "redo"), history);
    history = edit(history, previous => previous + 1);
    history = edit(history, previous => previous + 1);
    history = step(history, "undo");
    assert.equal(history.present, 1);
    assert.equal(step(history, "redo").present, 2);
    assert.equal(edit(history, previous => previous), history);
    history = edit(history, 3);
    assert.equal(history.future.length, 0);
    assert.equal(step(history, "redo"), history);
});

test("retains at most 50 undo steps and resets both stacks when replacing the document", () => {
    let history = createHistory(0);
    for (let value = 1; value <= historyLimit + 5; value++) history = edit(history, value);
    assert.equal(history.past.length, 50);
    assert.equal(history.past[0], 5);
    for (let i = 0; i < historyLimit; i++) history = step(history, "undo");
    assert.equal(history.present, 5);
    assert.equal(history.future.length, 50);
    assert.deepEqual(historyReducer(history, { type: "reset", present: "other document" }), createHistory("other document"));
});

test("records nested block edits, drag moves, page operations, and navigation in one timeline", () => {
    const heading = { id: "heading", type: "heading", content: "Welcome" };
    const section = { id: "section", type: "section", content: "", children: [heading] };
    const initial = {
        pages: [{ id: "home", slug: "", title: "Home", blocks: [section] }],
        navigation: [{ id: "nav-home", pageId: "home" }],
    };
    const editHome = update => site => ({
        ...site,
        pages: [{ ...site.pages[0], blocks: update(site.pages[0].blocks) }, ...site.pages.slice(1)],
    });
    const snapshots = [initial];
    let history = createHistory(initial);

    for (const update of [
        editHome(blocks => insertElement(blocks, { ...heading, id: "second" })),
        editHome(blocks => updateElement(blocks, heading.id, block => ({ ...block, content: "Changed", properties: { style: { fontSize: 24 } } }))),
        editHome(blocks => moveElement(blocks, "second", { parentId: section.id })),
        editHome(blocks => duplicateElement(blocks, "second", { ...heading, id: "copy" })),
        editHome(blocks => deleteElement(blocks, heading.id)),
        site => createPage(site, "work"),
        site => updatePageDetails(site, "work", { slug: "work", title: "Work", description: "" }),
        site => duplicatePage(site, "work", "work-copy"),
        site => deletePage(site, "work"),
        site => ({ ...site, navigation: site.navigation.map(entry => entry.pageId === "work-copy" ? { ...entry, hidden: false } : entry) }),
    ]) {
        history = edit(history, update);
        snapshots.push(history.present);
    }

    for (let i = snapshots.length - 2; i >= 0; i--) {
        history = step(history, "undo");
        assert.equal(history.present, snapshots[i]);
    }
    for (const snapshot of snapshots.slice(1)) {
        history = step(history, "redo");
        assert.equal(history.present, snapshot);
    }
    assert.deepEqual(initial.pages[0].blocks, [section]);
});

test("supports Ctrl and Command shortcuts without replacing native text-field undo", () => {
    const shortcut = (key, modifiers) => getHistoryShortcut({ key, ...modifiers });
    assert.equal(shortcut("z", { ctrlKey: true }), "undo");
    assert.equal(shortcut("z", { metaKey: true }), "undo");
    assert.equal(shortcut("y", { ctrlKey: true }), "redo");
    assert.equal(shortcut("Y", { metaKey: true }), "redo");
    assert.equal(shortcut("Z", { ctrlKey: true, shiftKey: true }), "redo");
    assert.equal(shortcut("Z", { metaKey: true, shiftKey: true }), "redo");
    for (const target of [
        { closest: () => ({ tagName: "INPUT", type: "text" }) },
        { closest: () => ({ tagName: "INPUT", type: "number" }) },
        { closest: () => ({ tagName: "TEXTAREA" }) },
        { isContentEditable: true },
    ]) {
        assert.equal(shortcut("z", { target, ctrlKey: true }), null);
    }
    assert.equal(shortcut("z", { target: { closest: () => ({ type: "range" }) }, ctrlKey: true }), "undo");
    assert.equal(shortcut("z", { ctrlKey: true, isComposing: true }), null);
    assert.equal(shortcut("z", { ctrlKey: true, defaultPrevented: true }), null);
});

test("undo and redo save as new remote revisions, including undo during an in-flight save", async () => {
    let release;
    const wait = new Promise(resolve => { release = resolve; });
    const saved = [];
    const publications = [];
    const seed = { title: "Original" };
    let history = createHistory(seed);
    const writer = createDraftWriter({
        async saveDraft(site, revision) {
            if (!saved.length) await wait;
            saved.push([site.title, revision]);
            return revision + 1;
        },
        async publish(revision) { publications.push(revision); },
    }, seed, 7);

    history = edit(history, { title: "Edited" });
    const saving = writer.publish(history.present);
    history = step(history, "undo");
    assert.equal(history.present, writer.saved);
    assert.equal(writer.pending, 1);
    const undoSave = writer.save(history.present);
    history = step(history, "redo");
    const redoSave = writer.save(history.present);
    release();
    await Promise.all([saving, undoSave, redoSave]);
    assert.deepEqual(saved, [["Edited", 7], ["Original", 8], ["Edited", 9]]);
    assert.deepEqual(publications, [8]);
    assert.equal(writer.revision, 10);
    assert.equal(writer.pending, 0);
});
