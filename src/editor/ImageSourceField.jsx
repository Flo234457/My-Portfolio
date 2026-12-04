export function ImageSourceField({ source = "", mediaId, onChange, onChooseMedia }) {
    const managed = Boolean(mediaId) || source.startsWith("data:image/");
    return (
        <div className="space-y-2">
            <button type="button" className="rounded border border-text/25 px-2 py-1.5 text-xs hover:bg-primary/60" onClick={onChooseMedia}>
                Choose from Media Library
            </button>
            {managed && (
                <div className="flex items-center justify-between gap-1 text-xs text-secondary">
                    <span>{mediaId ? "Library image" : "Embedded image"}</span>
                    <button type="button" className="rounded px-1 py-1 underline hover:bg-primary/60" onClick={() => onChange("")}>Remove</button>
                </div>
            )}
            <label className="block space-y-1">
                <span className="text-sm font-medium">Image URL</span>
                <input
                    className="w-full rounded-md border border-text/25 bg-white p-2 text-sm"
                    value={managed ? "" : source}
                    placeholder={managed ? "Paste a URL to replace the image" : undefined}
                    onChange={event => onChange(event.target.value)}
                />
            </label>
        </div>
    );
}
