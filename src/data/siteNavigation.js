export function externalHref(value) {
    const url = value?.trim();
    if (!/^https?:\/\//i.test(url ?? "")) return null;
    try {
        return new URL(url).href;
    } catch {
        return null;
    }
}

export function pageHref(page) {
    return `/${page.slug}`;
}

export function opensInNewTab(href) {
    if (!href) return false;
    const url = new URL(href, window.location.href);
    return (url.protocol === "https:" || url.protocol === "http:") && url.origin !== window.location.origin;
}

export function getNavigationLinks(pages, navigation) {
    const pagesById = new Map(pages.map(page => [page.id, page]));
    return navigation.flatMap(entry => {
        if (entry.hidden) return [];
        if (entry.pageId != null) {
            const page = pagesById.get(entry.pageId);
            return page ? [{ id: entry.id, pageId: page.id, label: entry.label?.trim() || page.title, href: pageHref(page) }] : [];
        }
        const href = externalHref(entry.href);
        const label = entry.label?.trim();
        return href && label ? [{ id: entry.id, label, href }] : [];
    });
}
