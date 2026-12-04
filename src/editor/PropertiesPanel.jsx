export function PropertiesPanel() {
    return (
        <aside
            aria-labelledby="editor-properties-title"
            tabIndex={0}
            className="overflow-auto overscroll-contain border-t border-text/15 bg-cream p-4 focus-visible:outline-offset-[-4px] md:border-t-0 md:border-l"
        >
            <h2 id="editor-properties-title" className="font-semibold">Properties</h2>
        </aside>
    );
}
