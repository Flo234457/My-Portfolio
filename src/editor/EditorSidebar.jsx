import { elementLibrary } from "./elements";
import { LayersPanel } from "./LayersPanel";
import { DragHandle } from "./EditorDragDrop";

export function EditorSidebar({ pages, selectedPageId, onSelectPage, onAddPage, onAddElement, blocks, selection }) {
    return (
        <aside
            aria-labelledby="editor-pages-title"
            tabIndex={0}
            className="overflow-auto overscroll-contain border-b border-text/15 bg-cream p-4 focus-visible:outline-offset-[-4px] md:border-r md:border-b-0"
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="editor-pages-title" className="font-semibold">Pages</h2>
                <button type="button" className="rounded-md border border-text/25 px-2 py-1 text-xs font-medium hover:bg-primary/60" onClick={onAddPage}>New page</button>
            </div>
            <ul className="mt-3 space-y-1">
                {pages.map(page => (
                    <li key={page.id}>
                        <button
                            type="button"
                            aria-pressed={page.id === selectedPageId}
                            onClick={() => onSelectPage(page.id)}
                            className="min-h-11 w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm hover:bg-primary/60 aria-pressed:bg-primary aria-pressed:font-semibold"
                        >
                            {page.title}
                        </button>
                    </li>
                ))}
            </ul>
            <section className="mt-5 border-t border-text/15 pt-4" aria-labelledby="editor-elements-title">
                <h2 id="editor-elements-title" className="font-semibold">Elements</h2>
                <ul className="mt-2 grid gap-1">
                    {elementLibrary.map(element => (
                        <li key={element.type} className="flex items-center gap-1">
                            <button
                                type="button"
                                className="min-h-8 flex-1 cursor-pointer rounded-md border border-text/20 px-2 text-left text-xs font-medium hover:bg-primary/60"
                                aria-label={`Add ${element.label.toLowerCase()}`}
                                onClick={() => onAddElement(element)}
                            >
                                {element.label}
                            </button>
                            <DragHandle source={{ template: element, label: element.label }} />
                        </li>
                    ))}
                </ul>
            </section>
            <LayersPanel key={selectedPageId} blocks={blocks} selection={selection} />
        </aside>
    );
}
