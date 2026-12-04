export function EditorSidebar() {
    return (
        <aside
            aria-labelledby="editor-pages-title"
            tabIndex={0}
            className="overflow-auto overscroll-contain border-b border-text/15 bg-cream p-4 focus-visible:outline-offset-[-4px] md:border-r md:border-b-0"
        >
            <h2 id="editor-pages-title" className="font-semibold">Pages</h2>
        </aside>
    );
}
