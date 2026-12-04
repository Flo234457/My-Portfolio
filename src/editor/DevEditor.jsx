import { useState } from "react";
import { pages } from "../data/pages";
import { homePage } from "../data/profile";
import { normalizeStyleValue } from "../data/elementStyles";
import { EditorToolbar } from "./EditorToolBar";
import { EditorSidebar } from "./EditorSidebar";
import { EditorCanvas } from "./EditorCanvas";
import { PropertiesPanel } from "./PropertiesPanel";
import { copyElement } from "./elements";

const initialPages = [homePage, ...pages];

export const DevEditor = () => {
    const [selectedSlug, setSelectedSlug] = useState(homePage.slug);
    const [selectedBlockId, setSelectedBlockId] = useState(null);
    const [draftPages, setDraftPages] = useState(initialPages);
    const selectedPage = draftPages.find(page => page.slug === selectedSlug);
    const selectedIndex = selectedPage.blocks.findIndex(block => block.id === selectedBlockId);
    const selectedBlock = selectedPage.blocks[selectedIndex];

    function selectPage(slug) {
        if (slug === selectedSlug) return;
        setSelectedSlug(slug);
        setSelectedBlockId(null);
    }

    function updateBlocks(update) {
        setDraftPages(currentPages => currentPages.map(page => (
            page.slug === selectedSlug ? { ...page, blocks: update(page.blocks) } : page
        )));
    }

    function updateBlock({ content, properties }) {
        updateBlocks(blocks => blocks.map(block => (
            block.id === selectedBlockId ? {
                ...block,
                content: content ?? block.content,
                ...(properties && { properties: { ...block.properties, ...properties } }),
            } : block
        )));
    }

    function updateStyle(key, input) {
        const value = normalizeStyleValue(key, input);
        updateBlocks(blocks => blocks.map(block => {
            if (block.id !== selectedBlockId) return block;
            const style = { ...block.properties?.style };
            if (value === undefined) delete style[key];
            else style[key] = value;
            return { ...block, properties: { ...block.properties, style } };
        }));
    }

    function addElement(template) {
        const element = copyElement(template);
        updateBlocks(blocks => [...blocks, element]);
        setSelectedBlockId(element.id);
    }

    function duplicateElement() {
        if (!selectedBlock) return;
        const duplicate = copyElement(selectedBlock);
        updateBlocks(blocks => blocks.flatMap(block => (
            block.id === selectedBlockId ? [block, duplicate] : [block]
        )));
        setSelectedBlockId(duplicate.id);
    }

    function deleteElement() {
        if (!selectedBlock) return;
        const nextBlock = selectedPage.blocks[selectedIndex + 1] ?? selectedPage.blocks[selectedIndex - 1];
        updateBlocks(blocks => blocks.filter(block => block.id !== selectedBlockId));
        setSelectedBlockId(nextBlock?.id ?? null);
    }

    function moveElement(offset) {
        updateBlocks(blocks => {
            const index = blocks.findIndex(block => block.id === selectedBlockId);
            const destination = index + offset;
            if (index < 0 || destination < 0 || destination >= blocks.length) return blocks;
            const reordered = [...blocks];
            reordered.splice(index, 1);
            reordered.splice(destination, 0, blocks[index]);
            return reordered;
        });
    }

    return (
        <div className="grid h-dvh grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-background text-text">
            <EditorToolbar />

            <main className="grid min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] md:grid-cols-[12rem_minmax(0,1fr)_14rem] md:grid-rows-[minmax(0,1fr)]">
                <EditorSidebar
                    pages={draftPages}
                    selectedSlug={selectedSlug}
                    onSelectPage={selectPage}
                    onAddElement={addElement}
                />
                <EditorCanvas
                    key={selectedSlug}
                    page={selectedPage}
                    selection={{ id: selectedBlockId, onSelect: setSelectedBlockId }}
                />
                <PropertiesPanel
                    key={selectedBlockId}
                    block={selectedBlock}
                    onChange={updateBlock}
                    onStyleChange={updateStyle}
                    onDelete={deleteElement}
                    onDuplicate={duplicateElement}
                    onMove={moveElement}
                    canMoveUp={selectedIndex > 0}
                    canMoveDown={selectedIndex >= 0 && selectedIndex < selectedPage.blocks.length - 1}
                />
            </main>

        </div>
    );
};
