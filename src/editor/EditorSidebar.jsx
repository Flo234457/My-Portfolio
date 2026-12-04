export function EditorSidebar({ pages, selectedSlug, onSelectPage }) {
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
        </aside>
    );
}
