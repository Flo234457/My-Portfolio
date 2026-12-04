import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Index } from "../pages/index";
import { PageContent } from "../pages/PageRenderer";
import { CanvasBlock, DropZone } from "./EditorDragDrop";
import { Navbar } from "../Layout/Navbar";
import { ResponsiveSurface } from "../components/ResponsiveSurface";
import { devices } from "../data/responsive";
import { useMediaBackground } from "../components/useMediaSource";

export function EditorCanvas({ page, selection, canDrop, navigationLinks, onSelectPage, homePageId, device }) {
    const emptyBackground = useMediaBackground(page.blocks.length === 0 ? page.background : undefined);
    const previewRef = useRef(null);
    const canvasRef = useRef(null);
    const [availableWidth, setAvailableWidth] = useState(null);
    const selectedId = selection.id;
    const previewWidth = devices.find(preset => preset.id === device).width;
    const zoom = Math.min(1, (availableWidth ?? previewWidth) / previewWidth);
    const previewSelection = {
        ...selection,
        decorate: (block, parentId, element) => (
            <CanvasBlock block={block} parentId={parentId} canDrop={canDrop}>{element}</CanvasBlock>
        ),
    };

    useLayoutEffect(() => {
        const observer = new ResizeObserver(([entry]) => setAvailableWidth(entry.contentRect.width));
        observer.observe(canvasRef.current);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (selectedId === null) return;
        previewRef.current.querySelector('[data-editor-element="selected"]')
            ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }, [selectedId, device]);

    return (
        <section
            ref={canvasRef}
            aria-label={`Editor canvas: ${page.title}`}
            tabIndex={0}
            className="overflow-auto overscroll-contain p-4 focus-visible:outline-offset-[-4px]"
        >
            <ResponsiveSurface width={previewWidth} zoom={zoom || 1} className="mx-auto">
                <Navbar links={navigationLinks} selectedPageId={page.id} onSelectPage={onSelectPage} homePageId={homePageId} />
                <div ref={previewRef} className="editor-page-preview">
                    {page.blocks.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-text/25 bg-cream p-6" {...emptyBackground}>
                            <h2 className="font-semibold">This page is empty</h2>
                            <p className="mt-1 text-sm text-secondary">Add or drag a block from Elements.</p>
                        </div>
                    ) : page.slug === "" ? (
                        <Index page={page} selection={previewSelection} />
                    ) : (
                        <PageContent page={page} selection={previewSelection} />
                    )}
                    <DropZone destination={{ parentId: null, beforeId: null }} label="End of page" canDrop={canDrop} />
                </div>
            </ResponsiveSurface>
        </section>
    );
}
