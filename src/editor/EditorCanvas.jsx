import { useEffect, useRef } from "react";
import { Index } from "../pages/index";
import { PageContent } from "../pages/PageRenderer";

export function EditorCanvas({ page, selection }) {
    const previewRef = useRef(null);
    const selectedId = selection.id;

    useEffect(() => {
        if (selectedId === null) return;
        previewRef.current.querySelector('[data-editor-element="selected"]')
            ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }, [selectedId]);

    return (
        <section
            aria-label={`Editor canvas: ${page.title}`}
            tabIndex={0}
            className="overflow-auto overscroll-contain p-4 focus-visible:outline-offset-[-4px]"
        >
            <div ref={previewRef} className="editor-page-preview">
                {page.blocks.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-text/25 bg-cream p-6">
                        <h2 className="font-semibold">This page is empty</h2>
                        <p className="mt-1 text-sm text-secondary">Choose a block from Elements to get started.</p>
                    </div>
                ) : page.slug === "" ? (
                    <Index page={page} selection={selection} />
                ) : (
                    <PageContent page={page} selection={selection} />
                )}
            </div>
        </section>
    );
}
