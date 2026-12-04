import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/authContext";
import { homePage, isHomeIntroBlock } from "../data/profile";
import { getNavigationLinks } from "../data/siteNavigation";
import { normalizeStyleValue } from "../data/elementStyles";
import { isLayout } from "../data/layouts";
import { EditorToolbar } from "./EditorToolBar";
import { EditorSidebar } from "./EditorSidebar";
import { EditorCanvas } from "./EditorCanvas";
import { PropertiesPanel } from "./PropertiesPanel";
import { copyElement } from "./elements";
import { canMoveElement, deleteElement, duplicateElement, findElement, insertElement, moveElement, updateElement } from "./elementTree";
import { EditorDragDrop } from "./EditorDragDrop";
import { NavigationPanel } from "./NavigationPanel";
import { PageSettings } from "./PageSettings";
import { createPage, deletePage, duplicatePage, updatePageDetails } from "./pageManagement";
import { useDraftSite } from "./useDraftSite";
import { DraftPreview } from "./DraftPreview";

export const DevEditor = () => {
    const { session, logout } = useAuth();
    const draft = useDraftSite(session.user.id);
    const [exitError, setExitError] = useState("");
    if (draft.loading) return <p className="p-6" role="status">Loading draft…</p>;
    if (!draft.site) {
        return (
            <section className="space-y-3 p-6">
                <p role="alert">{exitError || draft.error}</p>
                <button type="button" className="rounded border px-3 py-2" onClick={draft.retry}>Retry loading draft</button>
                <button type="button" className="ml-2 rounded border px-3 py-2" onClick={() => logout().catch(error => setExitError(error.message))}>Log out</button>
            </section>
        );
    }

    return <EditorWorkspace draft={draft} logout={logout} />;
};

function EditorWorkspace({ draft, logout }) {
    const navigate = useNavigate();
    const [selectedPageId, setSelectedPageId] = useState(homePage.id);
    const [selectedBlockId, setSelectedBlockId] = useState(null);
    const { site: draftSite, setSite: setDraftSite } = draft;
    const [previewOpen, setPreviewOpen] = useState(false);
    const [storageMessage, setStorageMessage] = useState("");
    const [inspector, setInspector] = useState("element");
    const [device, setDevice] = useState("desktop");
    const [animationReplay, setAnimationReplay] = useState(null);
    const selectedPage = draftSite.pages.find(page => page.id === selectedPageId);
    const navigationLinks = getNavigationLinks(draftSite.pages, draftSite.navigation);
    const selected = findElement(selectedPage.blocks, selectedBlockId);
    const selectedBlock = selected?.block;
    const selection = { id: selectedBlockId, onSelect: selectBlock, animationReplay };

    async function publish() {
        if (!window.confirm("Publish this draft to the public website?")) return;
        setStorageMessage("");
        if (await draft.publish()) setStorageMessage("Published to the website.");
    }

    async function exit(signOut = false) {
        if (!await draft.save() && (!signOut || !window.confirm("The draft could not be saved. Log out anyway? Unsaved edits are only kept in this tab."))) return;
        try {
            if (signOut) await logout();
            navigate("/");
        } catch (error) {
            setStorageMessage(error.message);
        }
    }

    function selectPage(id) {
        if (id === selectedPageId) return;
        setSelectedPageId(id);
        setSelectedBlockId(null);
    }

    function selectBlock(id) {
        setSelectedBlockId(id);
        setInspector("element");
    }

    function addPage() {
        const id = crypto.randomUUID();
        setDraftSite(current => createPage(current, id));
        selectPage(id);
        setInspector("page");
    }

    function copyPage() {
        const id = crypto.randomUUID();
        setDraftSite(duplicatePage(draftSite, selectedPageId, id));
        selectPage(id);
    }

    function removePage() {
        if (selectedPage.slug === "") return;
        setDraftSite(current => deletePage(current, selectedPageId));
        selectPage(homePage.id);
    }

    function updateNavigation(update) {
        setDraftSite(current => ({ ...current, navigation: update(current.navigation) }));
    }

    function moveNavigationEntry(id, offset) {
        updateNavigation(entries => {
            const index = entries.findIndex(entry => entry.id === id);
            const destination = index + offset;
            if (index < 0 || !entries[destination]) return entries;
            const reordered = [...entries];
            [reordered[index], reordered[destination]] = [entries[destination], entries[index]];
            return reordered;
        });
    }

    function addExternalLink() {
        const id = crypto.randomUUID();
        updateNavigation(entries => [...entries, { id, label: "", href: "" }]);
        return id;
    }

    function updateBlocks(update) {
        setDraftSite(current => ({
            ...current,
            pages: current.pages.map(page => {
                if (page.id !== selectedPageId) return page;
                const blocks = update(page.blocks);
                return {
                    ...page,
                    blocks: page.id === homePage.id
                        ? [...blocks.filter(block => isHomeIntroBlock(block.id)), ...blocks.filter(block => !isHomeIntroBlock(block.id))]
                        : blocks,
                };
            }),
        }));
    }

    function updateBlock({ content, properties }) {
        updateBlocks(blocks => updateElement(blocks, selectedBlockId, block => ({
            ...block,
            content: content ?? block.content,
            ...(properties && { properties: { ...block.properties, ...properties } }),
        })));
    }

    function updateStyle(key, input, scope = "base") {
        const value = normalizeStyleValue(key, input);
        updateBlocks(blocks => updateElement(blocks, selectedBlockId, block => {
            const properties = block.properties ?? {};
            const responsive = properties.responsive ?? {};
            const override = responsive[scope] ?? {};
            const style = { ...(scope === "base" ? properties.style : override.style) };
            if (value === undefined) delete style[key];
            else style[key] = value;
            return {
                ...block,
                properties: scope === "base"
                    ? { ...properties, style }
                    : { ...properties, responsive: { ...responsive, [scope]: { ...override, style } } },
            };
        }));
    }

    function updateBlockGroup(group, key, value) {
        updateBlocks(blocks => updateElement(blocks, selectedBlockId, block => ({
            ...block,
            properties: { ...block.properties, [group]: { ...block.properties?.[group], [key]: value } },
        })));
    }

    function updateVisibility(breakpoint, hidden) {
        updateBlocks(blocks => updateElement(blocks, selectedBlockId, block => {
            const responsive = block.properties?.responsive ?? {};
            return {
                ...block,
                properties: { ...block.properties, responsive: { ...responsive, [breakpoint]: { ...responsive[breakpoint], hidden } } },
            };
        }));
    }

    function updatePageBackground(key, value) {
        setDraftSite(current => ({
            ...current,
            pages: current.pages.map(page => page.id === selectedPageId
                ? { ...page, background: { ...page.background, [key]: value } }
                : page),
        }));
    }

    function updateLayout(key, value) {
        updateBlockGroup("layout", key, value);
    }

    function addElement(template, destination = { parentId: isLayout(selectedBlock) ? selectedBlockId : selected?.parentId }) {
        const element = copyElement(template);
        updateBlocks(blocks => insertElement(blocks, element, destination));
        selectBlock(element.id);
    }

    function duplicateSelection() {
        if (!selectedBlock) return;
        const duplicate = copyElement(selectedBlock);
        updateBlocks(blocks => duplicateElement(blocks, selectedBlockId, duplicate));
        selectBlock(duplicate.id);
    }

    function deleteSelection() {
        if (!selected) return;
        const nextBlock = selected.siblings[selected.index + 1] ?? selected.siblings[selected.index - 1];
        updateBlocks(blocks => deleteElement(blocks, selectedBlockId));
        setSelectedBlockId(nextBlock?.id ?? selected.parentId);
    }

    function canMoveSelection(offset) {
        const neighbour = selected?.siblings[selected.index + offset];
        if (!neighbour) return false;
        return selectedPageId !== homePage.id || selected.parentId !== null
            || isHomeIntroBlock(selectedBlockId) === isHomeIntroBlock(neighbour.id);
    }

    function moveSelection(offset) {
        if (!canMoveSelection(offset)) return;
        const beforeId = selected.siblings[selected.index + (offset > 0 ? 2 : -1)]?.id ?? null;
        updateBlocks(blocks => moveElement(blocks, selectedBlockId, { parentId: selected.parentId, beforeId }));
    }

    function canDrop(source, destination) {
        if (source && selectedPageId === homePage.id && destination.parentId === null
            && isHomeIntroBlock(source.blockId) !== isHomeIntroBlock(destination.beforeId)) return false;
        return Boolean(source && (source.template || canMoveElement(selectedPage.blocks, source.blockId, destination)));
    }

    function dropElement(source, destination) {
        if (!canDrop(source, destination)) return;
        if (source.template) {
            addElement(source.template, destination);
        } else {
            updateBlocks(blocks => moveElement(blocks, source.blockId, destination));
            selectBlock(source.blockId);
        }
    }

    return (
        <EditorDragDrop onDrop={dropElement}>
            <div className="grid h-dvh grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-background text-text">
                <EditorToolbar
                    device={device}
                    onDeviceChange={setDevice}
                    status={draft.status}
                    message={[draft.error, storageMessage].filter(Boolean).join(" ")}
                    onSave={() => { setStorageMessage(""); draft.save(); }}
                    onPreview={() => setPreviewOpen(true)}
                    onPublish={publish}
                    onExit={() => exit()}
                    onLogout={() => exit(true)}
                    disabled={draft.saving}
                    onRestoreLegacy={draft.legacyDraft ? () => {
                        if (!window.confirm("Load the earlier draft from this browser into the current remote draft?")) return;
                        draft.restoreLegacy();
                        selectPage(homePage.id);
                        setSelectedBlockId(null);
                        setInspector("element");
                    } : null}
                />

                <main className="grid min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] md:grid-cols-[12rem_minmax(0,1fr)_14rem] md:grid-rows-[minmax(0,1fr)]">
                    <EditorSidebar
                        pages={draftSite.pages}
                        selectedPageId={selectedPageId}
                        onSelectPage={selectPage}
                        onAddPage={addPage}
                        onAddElement={addElement}
                        blocks={selectedPage.blocks}
                        selection={selection}
                    />
                    <EditorCanvas
                        key={selectedPageId}
                        page={selectedPage}
                        selection={selection}
                        canDrop={canDrop}
                        navigationLinks={navigationLinks}
                        onSelectPage={selectPage}
                        homePageId={homePage.id}
                        device={device}
                    />
                    <div className="flex min-h-0 flex-col overflow-hidden border-t border-text/15 bg-cream md:border-t-0 md:border-l">
                        <div className="flex shrink-0 flex-wrap gap-1 border-b border-text/15 p-2" role="group" aria-label="Inspector">
                            {[["element", "Element"], ["page", "Page"], ["navigation", "Navigation"]].map(([value, label]) => (
                                <button
                                    key={value}
                                    type="button"
                                    aria-pressed={inspector === value}
                                    className="rounded px-2 py-2 text-xs font-medium hover:bg-primary/60 aria-pressed:bg-primary"
                                    onClick={() => setInspector(value)}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                        {inspector === "page" ? (
                            <PageSettings
                                key={selectedPageId}
                                page={selectedPage}
                                pages={draftSite.pages}
                                onSave={details => setDraftSite(current => updatePageDetails(current, selectedPageId, details))}
                                onDuplicate={copyPage}
                                onDelete={removePage}
                                onBackgroundChange={updatePageBackground}
                            />
                        ) : inspector === "navigation" ? (
                            <NavigationPanel
                                pages={draftSite.pages}
                                navigation={draftSite.navigation}
                                onUpdate={(id, patch) => updateNavigation(entries => entries.map(entry => entry.id === id ? { ...entry, ...patch } : entry))}
                                onMove={moveNavigationEntry}
                                onAddExternal={addExternalLink}
                                onRemove={id => updateNavigation(entries => entries.filter(entry => entry.id !== id))}
                            />
                        ) : (
                            <PropertiesPanel
                                key={selectedBlockId}
                                block={selectedBlock}
                                onChange={updateBlock}
                                onStyleChange={updateStyle}
                                device={device}
                                onDeviceChange={setDevice}
                                onVisibilityChange={updateVisibility}
                                onAnimationChange={(key, value) => updateBlockGroup("animation", key, value)}
                                onReplay={() => setAnimationReplay(current => ({ id: selectedBlockId, token: (current?.token ?? 0) + 1 }))}
                                onBackgroundChange={(key, value) => updateBlockGroup("background", key, value)}
                                onLayoutChange={updateLayout}
                                onDelete={deleteSelection}
                                onDuplicate={duplicateSelection}
                                onMove={moveSelection}
                                canMoveUp={canMoveSelection(-1)}
                                canMoveDown={canMoveSelection(1)}
                            />
                        )}
                    </div>
                </main>

            </div>
            {previewOpen && <DraftPreview site={draftSite} pageId={selectedPageId} onClose={() => setPreviewOpen(false)} />}
        </EditorDragDrop>
    );
}
