import { createDocument, parseDocument } from "./siteDocument.js";

export const draftKey = "portfolio:website:draft:v1";
export const publishedKey = "portfolio:website:published:v1";

export function createLocalSiteStorage(getStorage) {
    function read(key) {
        const text = getStorage().getItem(key);
        return text === null ? null : parseDocument(text);
    }

    function write(key, site) {
        const text = JSON.stringify(createDocument(site));
        getStorage().setItem(key, text);
    }

    return {
        loadDraft: () => read(draftKey),
        saveDraft: site => write(draftKey, site),
        loadPublished: () => read(publishedKey),
        publish: site => write(publishedKey, site),
    };
}

export function restoreDraft(storage, fallback) {
    try {
        return { site: storage.loadDraft() ?? fallback, error: null };
    } catch (error) {
        return { site: fallback, error };
    }
}

export const localSiteStorage = createLocalSiteStorage(() => window.localStorage);
