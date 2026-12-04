const reservedSlugs = new Set(["dev", "assets"]);
export const maxSlugLength = 64;

export function normalizeSlug(value) {
    return value.trim().replace(/^\//, "").toLowerCase();
}

export function validateSlug(value, pages, pageId) {
    const slug = normalizeSlug(value);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > maxSlugLength) {
        return "Use up to 64 lowercase letters, numbers, and single hyphens between words.";
    }
    if (reservedSlugs.has(slug)) return `/${slug} is reserved.`;
    if (pages.some(page => page.id !== pageId && page.slug === slug)) return `/${slug} is already in use.`;
    return "";
}
