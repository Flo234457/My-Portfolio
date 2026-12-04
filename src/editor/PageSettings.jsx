import { useState } from "react";
import { normalizeSlug, validateSlug } from "./pageManagement";
import { BackgroundControls } from "./VisualEffectControls";

const fieldClass = "w-full rounded-md border border-text/25 bg-white p-2 text-sm";
const buttonClass = "min-h-9 rounded-md border border-text/25 px-2 text-sm hover:bg-primary/60 disabled:opacity-40";

const detailsKey = ({ title, slug, description }) => JSON.stringify([title, slug, description ?? ""]);

export function PageSettings({ page, pages, onSave, onDuplicate, onDelete, onBackgroundChange, onChooseMedia }) {
    const pageDetails = { title: page.title, slug: page.slug, description: page.description ?? "" };
    const [details, setDetails] = useState(pageDetails);
    const [sourceKey, setSourceKey] = useState(() => detailsKey(pageDetails));
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [saved, setSaved] = useState(false);
    const isHome = page.slug === "";
    const slugError = isHome ? "" : validateSlug(details.slug, pages, page.id);
    const hasChanges = details.title !== page.title || details.slug !== page.slug || details.description !== (page.description ?? "");

    if (sourceKey !== detailsKey(pageDetails)) {
        setSourceKey(detailsKey(pageDetails));
        setDetails(pageDetails);
        setSaved(false);
    }

    function update(key, value) {
        setDetails(current => ({ ...current, [key]: value }));
        setSaved(false);
    }

    function save(event) {
        event.preventDefault();
        if (slugError || !details.title.trim()) return;
        const cleaned = { title: details.title.trim(), slug: normalizeSlug(details.slug), description: details.description.trim() };
        onSave(cleaned);
        setDetails(cleaned);
        setSourceKey(detailsKey(cleaned));
        setSaved(true);
    }

    return (
        <section className="min-h-0 flex-1 overflow-auto p-4" aria-labelledby="editor-page-settings">
            <h2 id="editor-page-settings" className="font-semibold">Page settings</h2>
            <form className="mt-4 space-y-3" onSubmit={save}>
                <label className="block space-y-1">
                    <span className="text-sm font-medium">Page title</span>
                    <input className={fieldClass} value={details.title} required onChange={event => update("title", event.target.value)} />
                </label>
                <label className="block space-y-1">
                    <span className="text-sm font-medium">URL slug</span>
                    <input
                        className={fieldClass}
                        value={isHome ? "/" : details.slug}
                        readOnly={isHome}
                        aria-invalid={Boolean(slugError)}
                        aria-describedby={slugError ? "page-slug-error" : isHome ? "homepage-protection" : undefined}
                        onChange={event => update("slug", event.target.value)}
                    />
                </label>
                {slugError && <p id="page-slug-error" className="text-xs text-red-800" role="status">{slugError}</p>}
                {isHome && <p id="homepage-protection" className="text-xs text-secondary">The homepage always uses /.</p>}
                <label className="block space-y-1">
                    <span className="text-sm font-medium">SEO description</span>
                    <textarea rows={3} className={fieldClass} value={details.description} onChange={event => update("description", event.target.value)} />
                </label>
                <button type="submit" className={buttonClass} disabled={!hasChanges || !details.title.trim() || Boolean(slugError)}>Save page details</button>
                {saved && <p className="text-xs text-secondary" role="status">Saved to draft.</p>}
            </form>

            <div className="mt-4"><BackgroundControls settings={page.background} onChange={onBackgroundChange} onChooseMedia={onChooseMedia} /></div>
            <div className="mt-5 flex flex-wrap gap-2 border-t border-text/15 pt-4">
                <button type="button" className={buttonClass} onClick={onDuplicate}>Duplicate page</button>
                {!isHome && !confirmDelete && (
                    <button type="button" className={`${buttonClass} text-red-800`} onClick={() => setConfirmDelete(true)}>Delete page</button>
                )}
            </div>
            {confirmDelete && (
                <div className="mt-3 space-y-2 rounded-md border border-red-800/30 p-2" role="group" aria-labelledby="confirm-page-delete">
                    <p id="confirm-page-delete" className="text-sm">Delete {page.title} and all its elements from this draft?</p>
                    <div className="flex flex-wrap gap-2">
                        <button type="button" className={buttonClass} onClick={() => setConfirmDelete(false)}>Cancel</button>
                        <button type="button" className={`${buttonClass} text-red-800`} onClick={onDelete}>Confirm deletion</button>
                    </div>
                </div>
            )}
        </section>
    );
}
