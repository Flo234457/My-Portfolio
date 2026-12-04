export function PropertySection({ title, initiallyOpen, children }) {
    return (
        <details open={initiallyOpen} className="rounded-md border border-text/15">
            <summary className="cursor-pointer rounded-md px-2 py-2 text-sm font-semibold">{title}</summary>
            <div className="space-y-3 border-t border-text/15 p-2">{children}</div>
        </details>
    );
}
