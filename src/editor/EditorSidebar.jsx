import { elementLibrary } from "./elements";

export function EditorSidebar({ pages, selectedSlug, onSelectPage, onAddElement }) {
    return (
        <aside
            aria-labelledby="editor-pages-title"
            tabIndex={0}
            className="overflow-auto overscroll-contain border-b border-text/15 bg-cream p-4 focus-visible:outline-offset-[-4px] md:border-r md:border-b-0"
        >
            <h2 id="editor-pages-title" className="font-semibold">Pages</h2>
            <ul className="mt-3 space-y-1">
                {pages.map(page => (
                    <li key={page.slug}>
                        <button
                            type="button"
                            aria-pressed={page.slug === selectedSlug}
                            onClick={() => onSelectPage(page.slug)}
                            className="min-h-11 w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm hover:bg-primary/60 aria-pressed:bg-primary aria-pressed:font-semibold"
                        >
                            {page.title}
                        </button>
                    </li>
                ))}
            </ul>
            <section className="mt-5 border-t border-text/15 pt-4" aria-labelledby="editor-elements-title">
                <h2 id="editor-elements-title" className="font-semibold">Elements</h2>
                <ul className="mt-2 grid grid-cols-2 gap-2">
                    {elementLibrary.map(element => (
                        <li key={element.type}>
                            <button
                                type="button"
                                className="min-h-11 w-full cursor-pointer rounded-md border border-text/20 px-1 text-xs font-medium hover:bg-primary/60"
                                aria-label={`Add ${element.label.toLowerCase()}`}
                                onClick={() => onAddElement(element)}
                            >
                                {element.label}
                            </button>
                        </li>
                    ))}
                </ul>
            </section>
        </aside>
    );
}
