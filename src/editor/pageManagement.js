import { copyElement } from "./elements.js";
import { maxSlugLength, normalizeSlug, validateSlug } from "../data/pageSlugs.js";

export { normalizeSlug, validateSlug };

function availableSlug(base, pages) {
    for (let number = 1; ; number++) {
        const suffix = number === 1 ? "" : `-${number}`;
        const slug = base.slice(0, maxSlugLength - suffix.length).replace(/-+$/, "") + suffix;
        if (!validateSlug(slug, pages)) return slug;
    }
}

function addPage(site, page) {
    return {
        pages: [...site.pages, page],
        navigation: [...site.navigation, { id: `nav-${page.id}`, pageId: page.id, hidden: true }],
    };
}

export function createPage(site, id) {
    return addPage(site, {
        id,
        slug: availableSlug("untitled-page", site.pages),
        title: "Untitled page",
        description: "",
        blocks: [],
    });
}

export function duplicatePage(site, pageId, id) {
    const page = site.pages.find(candidate => candidate.id === pageId);
    if (!page) return site;
    const base = (page.slug || "home").slice(0, maxSlugLength - 5).replace(/-+$/, "");
    return addPage(site, {
        ...page,
        id,
        title: `${page.title} copy`,
        slug: availableSlug(`${base}-copy`, site.pages),
        blocks: page.blocks.map(copyElement),
        ...(page.background && { background: { ...page.background } }),
    });
}

export function deletePage(site, pageId) {
    if (!site.pages.some(page => page.id === pageId && page.slug !== "")) return site;
    return {
        pages: site.pages.filter(page => page.id !== pageId),
        navigation: site.navigation.filter(entry => entry.pageId !== pageId),
    };
}

export function updatePageDetails(site, pageId, { title, slug, description }) {
    const page = site.pages.find(candidate => candidate.id === pageId);
    if (!page || !title.trim() || (page.slug !== "" && validateSlug(slug, site.pages, pageId))) return site;
    return {
        ...site,
        pages: site.pages.map(candidate => candidate.id === pageId
            ? { ...candidate, title: title.trim(), slug: page.slug === "" ? "" : normalizeSlug(slug), description: description.trim() }
            : candidate),
    };
}
