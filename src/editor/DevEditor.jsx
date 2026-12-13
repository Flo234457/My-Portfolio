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
import { useHistoryShortcuts } from "./useHistoryShortcuts";
import { MediaLibrary } from "./MediaLibrary";
import { mediaBackground, referencedMediaIds, updateBackgroundValue } from "../data/mediaAssets";
import { MediaPreviewContext } from "../components/useMediaSource";

export const DevEditor = () => {
    const { session, logout } = useAuth();
    return <OwnerDraft key={session.user.id} ownerId={session.user.id} logout={logout} />;
};

function OwnerDraft({ ownerId, logout }) {
    const draft = useDraftSite(ownerId);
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
}

function EditorWorkspace({ draft, logout }) {
    const navigate = useNavigate();
    const [selectedPageId, setSelectedPageId] = useState(homePage.id);
    const [selectedBlockId, setSelectedBlockId] = useState(null);
    const { site: draftSite, setSite: setDraftSite } = draft;
    const [previewOpen, setPreviewOpen] = useState(false);
    const [storageMessage, setStorageMessage] = useState("");
    const [inspector, setInspector] = useState("element");
    const [device, setDevice] = useState("desktop");
    const [projectMediaTarget, setProjectMediaTarget] = useState(null);
    const [animationReplay, setAnimationReplay] = useState(null);
    const selectedPage = draftSite.pages.find(page => page.id === selectedPageId)
        ?? draftSite.pages.find(page => page.id === homePage.id);
    const navigationLinks = getNavigationLinks(draftSite.pages, draftSite.navigation);
    const selected = findElement(selectedPage.blocks, selectedBlockId);
    const selectedBlock = selected?.block;
    const selection = { id: selectedBlockId, onSelect: selectBlock, animationReplay };
    useHistoryShortcuts({ ...draft.history, enabled: !previewOpen });

    if (selectedPage.id !== selectedPageId) setSelectedPageId(selectedPage.id);
    if (selectedBlockId !== null && !selected) setSelectedBlockId(null);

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

    function updateNavigation(update, group) {
        setDraftSite(current => {
            const navigation = update(current.navigation);
            return navigation === current.navigation ? current : { ...current, navigation };
        }, group);
    }

    function updateNavigationEntry(id, patch) {
        const key = Object.keys(patch)[0];
        const group = key === "label" || key === "href" ? JSON.stringify(["navigation", id, key]) : undefined;
        updateNavigation(entries => {
            if (!entries.some(entry => entry.id === id && !Object.is(entry[key], patch[key]))) return entries;
            return entries.map(entry => entry.id === id ? { ...entry, ...patch } : entry);
        }, group);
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

    function updatePage(update, group) {
        setDraftSite(current => {
            const page = current.pages.find(item => item.id === selectedPageId);
            if (!page) return current;
            const next = update(page);
            if (next === page) return current;
            return { ...current, pages: current.pages.map(item => item === page ? next : item) };
        }, group);
    }

    function updateBlocks(update, field) {
        updatePage(page => {
            const updated = update(page.blocks);
            if (updated === page.blocks) return page;
            const blocks = page.id === homePage.id
                ? [...updated.filter(block => isHomeIntroBlock(block.id)), ...updated.filter(block => !isHomeIntroBlock(block.id))]
                : updated;
            if (blocks.length === page.blocks.length && blocks.every((block, index) => block === page.blocks[index])) return page;
            return { ...page, blocks };
        }, field ? JSON.stringify(["block", selectedPageId, selectedBlockId, ...field]) : undefined);
    }

    function updateBlock({ content, properties }, group) {
        const field = content !== undefined ? "content" : Object.keys(properties ?? {})[0];
        updateBlocks(blocks => updateElement(blocks, selectedBlockId, block => {
            const changedContent = content !== undefined && content !== block.content;
            const changedProperties = Object.entries(properties ?? {}).some(([key, value]) => !Object.is(block.properties?.[key], value));
            if (!changedContent && !changedProperties) return block;
            return { ...block, content: content ?? block.content, ...(properties && { properties: { ...block.properties, ...properties } }) };
        }), group === undefined ? ["content", field] : group);
    }

    function updateStyle(key, input, scope = "base") {
        const value = normalizeStyleValue(key, input);
        updateBlocks(blocks => updateElement(blocks, selectedBlockId, block => {
            const properties = block.properties ?? {};
            const responsive = properties.responsive ?? {};
            const override = responsive[scope] ?? {};
            const style = { ...(scope === "base" ? properties.style : override.style) };
            if (Object.is(style[key], value)) return block;
            if (value === undefined) delete style[key];
            else style[key] = value;
            return {
                ...block,
                properties: scope === "base"
                    ? { ...properties, style }
                    : { ...properties, responsive: { ...responsive, [scope]: { ...override, style } } },
            };
        }), ["style", scope, key]);
    }

    function updateBlockGroup(group, key, value) {
        updateBlocks(blocks => updateElement(blocks, selectedBlockId, block => (
            Object.is(block.properties?.[group]?.[key], value) ? block : {
                ...block,
                properties: { ...block.properties, [group]: { ...block.properties?.[group], [key]: value } },
            }
        )), [group, key]);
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
        updatePage(page => Object.is(page.background?.[key], value) && !(key === "source" && page.background?.mediaId)
            ? page
            : { ...page, background: updateBackgroundValue(page.background, key, value) },
        JSON.stringify(["page-background", selectedPageId, key]));
    }

    function updateBlockBackground(key, value) {
        updateBlocks(blocks => updateElement(blocks, selectedBlockId, block => {
            const background = block.properties?.background;
            if (Object.is(background?.[key], value) && !(key === "source" && background?.mediaId)) return block;
            return { ...block, properties: { ...block.properties, background: updateBackgroundValue(background, key, value) } };
        }), ["background", key]);
    }

    function assignMedia(target, asset) {
        if (target === "project-gallery" && projectMediaTarget) {
            updateBlocks(blocks => updateElement(blocks, selectedBlockId, block => ({
                ...block,
                properties: { ...block.properties, projects: block.properties.projects.map(project => project.id === projectMediaTarget.projectId
                    ? { ...project, gallery: [...project.gallery, { mediaId: asset.id, alt: asset.alt || asset.name, caption: "" }] }
                    : project) },
            })));
            setProjectMediaTarget(null);
            setInspector("element");
            return;
        }
        if (target === "page-background") {
            updatePage(page => ({ ...page, background: mediaBackground(asset, page.background) }));
        } else if (target === "block-background") {
            updateBlocks(blocks => updateElement(blocks, selectedBlockId, block => ({
                ...block, properties: { ...block.properties, background: mediaBackground(asset, block.properties?.background) },
            })));
        } else {
            updateBlocks(blocks => updateElement(blocks, selectedBlockId, block => ({
                ...block, content: asset.alt, properties: { ...block.properties, mediaId: asset.id, src: "" },
            })));
        }
    }

    function isMediaProtected(id) {
        return [draftSite, ...draft.history.past, ...draft.history.future].some(site => referencedMediaIds(site).has(id));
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
        <MediaPreviewContext.Provider value>
        <EditorDragDrop onDrop={dropElement}>
            <div className="grid h-dvh grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-background text-text" onBlur={draft.history.endGroup}>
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
                    onUndo={draft.history.undo}
                    onRedo={draft.history.redo}
                    canUndo={draft.history.canUndo}
                    canRedo={draft.history.canRedo}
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
                        pages={draftSite.pages}
                        selection={selection}
                        canDrop={canDrop}
                        navigationLinks={navigationLinks}
                        onSelectPage={selectPage}
                        homePageId={homePage.id}
                        device={device}
                    />
                    <div className="flex min-h-0 flex-col overflow-hidden border-t border-text/15 bg-cream md:border-t-0 md:border-l">
                        <div className="flex shrink-0 flex-wrap gap-1 border-b border-text/15 p-2" role="group" aria-label="Inspector">
                            {[["element", "Element"], ["page", "Page"], ["navigation", "Navigation"], ["media", "Media"]].map(([value, label]) => (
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
                                onChooseMedia={() => setInspector("media")}
                            />
                        ) : inspector === "navigation" ? (
                            <NavigationPanel
                                pages={draftSite.pages}
                                navigation={draftSite.navigation}
                                onUpdate={updateNavigationEntry}
                                onMove={moveNavigationEntry}
                                onAddExternal={addExternalLink}
                                onRemove={id => updateNavigation(entries => entries.filter(entry => entry.id !== id))}
                            />
                        ) : inspector === "media" ? (
                            <MediaLibrary
                                canAssignImage={selectedBlock?.type === "image"}
                                canAssignBackground={isLayout(selectedBlock)}
                                canAssignProject={Boolean(projectMediaTarget)}
                                isProtected={isMediaProtected}
                                onAssign={assignMedia}
                            />
                        ) : (
                            <PropertiesPanel
                                key={selectedBlockId}
                                block={selectedBlock}
                                parentId={selected?.parentId}
                                pages={draftSite.pages}
                                onChange={updateBlock}
                                onStyleChange={updateStyle}
                                device={device}
                                onDeviceChange={setDevice}
                                onVisibilityChange={updateVisibility}
                                onAnimationChange={(key, value) => updateBlockGroup("animation", key, value)}
                                onReplay={() => setAnimationReplay(current => ({ id: selectedBlockId, token: (current?.token ?? 0) + 1 }))}
                                onBackgroundChange={updateBlockBackground}
                                onChooseMedia={target => { setProjectMediaTarget(target?.kind === "project-gallery" ? target : null); setInspector("media"); }}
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
        </MediaPreviewContext.Provider>
    );
}
