import { createDocument, parseDocument } from "./siteDocument.js";

function checked({ data, error }) {
    if (error?.code === "40001") throw new Error("Another session saved a newer draft. Your edits are still open.");
    if (error) throw new Error("The website could not be saved or loaded. Please try again.");
    return data;
}

export function createOwnerSiteStorage(client) {
    return {
        async loadDraft(signal) {
            const query = client.from("website_drafts").select("document,revision").eq("site_key", "portfolio");
            const row = checked(await (signal ? query.abortSignal(signal) : query).single());
            return { site: parseDocument(JSON.stringify(row.document)), revision: row.revision };
        },
        async saveDraft(site, revision) {
            return checked(await client.rpc("save_website_draft", { p_document: createDocument(site), p_revision: revision }));
        },
        async publish(revision) {
            return checked(await client.rpc("publish_website_draft", { p_revision: revision }));
        },
    };
}

export function createDraftWriter(storage, initialSite, initialRevision) {
    let tail = Promise.resolve();
    let saved = initialSite;
    let revision = initialRevision;
    let pending = 0;

    function enqueue(site, publish) {
        pending++;
        const operation = tail.then(async () => {
            if (saved !== site) {
                revision = await storage.saveDraft(site, revision);
                saved = site;
            }
            if (publish) return storage.publish(revision);
        }).finally(() => { pending--; });
        tail = operation.catch(() => {});
        return operation;
    }

    return {
        save: site => enqueue(site, false),
        publish: site => enqueue(site, true),
        get revision() { return revision; },
        get saved() { return saved; },
        get pending() { return pending; },
    };
}
