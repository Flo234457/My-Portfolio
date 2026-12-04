import { parseDocument } from "./siteDocument.js";

// This client intentionally implements only the public snapshot query.
export function createSupabaseSiteStorage({ url, publishableKey, request = globalThis.fetch }) {
    if (!url || !publishableKey) return null;
    if (!publishableKey.startsWith("sb_publishable_")) {
        throw new Error("Supabase requires a publishable key.");
    }
    const endpoint = new URL("/rest/v1/website_versions", url);
    endpoint.search = new URLSearchParams({
        site_key: "eq.portfolio",
        select: "document",
        order: "version.desc",
        limit: "1",
    });

    return {
        async loadPublished(signal) {
            const response = await request(endpoint, { headers: { apikey: publishableKey }, signal });
            if (!response.ok) throw new Error("Unable to load the published website.");
            const [version] = await response.json();
            return version ? parseDocument(JSON.stringify(version.document)) : null;
        },
    };
}
