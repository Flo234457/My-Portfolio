import { useState } from "react";
import { externalHref, pageHref } from "../data/siteNavigation";

const fieldClass = "w-full rounded-md border border-text/25 bg-white p-2 text-sm";
const buttonClass = "min-h-8 rounded-md border border-text/25 px-2 text-xs hover:bg-primary/60 disabled:opacity-40";

export function NavigationPanel({ pages, navigation, onUpdate, onMove, onAddExternal, onRemove }) {
    const [newLinkId, setNewLinkId] = useState(null);
    const pagesById = new Map(pages.map(page => [page.id, page]));

    return (
        <section className="min-h-0 flex-1 overflow-auto p-4" aria-labelledby="editor-navigation-title">
            <h2 id="editor-navigation-title" className="font-semibold">Navigation</h2>
            <ol className="mt-3 space-y-2">
                {navigation.map((entry, index) => {
                    const page = pagesById.get(entry.pageId);
                    const label = entry.label?.trim() || page?.title || "External link";
                    const invalidUrl = !page && Boolean(entry.href) && !externalHref(entry.href);
                    return (
                        <li key={entry.id}>
                            <details className="rounded-md border border-text/15" open={entry.id === newLinkId ? true : undefined}>
                                <summary className="cursor-pointer break-words p-2 text-sm font-medium">
                                    {label}{entry.hidden && <span className="ml-1 text-xs text-secondary">· Hidden</span>}
                                </summary>
                                <div className="space-y-3 border-t border-text/15 p-2">
                                    <label className="block space-y-1">
                                        <span className="text-sm">Navigation label</span>
                                        <input className={fieldClass} value={entry.label ?? ""} placeholder={page?.title} onChange={event => onUpdate(entry.id, { label: event.target.value })} />
                                    </label>
                                    {page ? <p className="break-all text-xs text-secondary">{pageHref(page)}</p> : (
                                        <label className="block space-y-1">
                                            <span className="text-sm">External URL</span>
                                            <input
                                                type="url"
                                                className={fieldClass}
                                                value={entry.href}
                                                placeholder="https://example.com"
                                                aria-invalid={invalidUrl}
                                                aria-describedby={invalidUrl ? `${entry.id}-error` : undefined}
                                                onChange={event => onUpdate(entry.id, { href: event.target.value })}
                                            />
                                            {invalidUrl && <span id={`${entry.id}-error`} className="block text-xs text-red-800">Enter a full HTTP or HTTPS URL.</span>}
                                        </label>
                                    )}
                                    <label className="flex items-center gap-2 text-sm">
                                        <input type="checkbox" checked={!entry.hidden} onChange={event => onUpdate(entry.id, { hidden: !event.target.checked })} />
                                        Show in navbar
                                    </label>
                                    <div className="flex flex-wrap gap-1">
                                        <button type="button" className={buttonClass} disabled={index === 0} onClick={() => onMove(entry.id, -1)} aria-label={`Move ${label} up`}>Move up</button>
                                        <button type="button" className={buttonClass} disabled={index === navigation.length - 1} onClick={() => onMove(entry.id, 1)} aria-label={`Move ${label} down`}>Move down</button>
                                        {!page && <button type="button" className={buttonClass} onClick={() => onRemove(entry.id)}>Remove link</button>}
                                    </div>
                                </div>
                            </details>
                        </li>
                    );
                })}
            </ol>
            <button type="button" className={`mt-3 ${buttonClass}`} onClick={() => setNewLinkId(onAddExternal())}>Add external link</button>
        </section>
    );
}
