import seed from "./initialSite.json";

export const initialSite = seed;

export function findPublicPage(site, slug = "") {
    return site.pages.find(page => page.slug === slug.toLowerCase());
}
