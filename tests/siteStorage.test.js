import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createLocalSiteStorage, draftKey, publishedKey, restoreDraft } from "../src/storage/localSiteStorage.js";
import { createDocument, parseDocument } from "../src/storage/siteDocument.js";
import { createSupabaseSiteStorage } from "../src/storage/supabaseSiteStorage.js";

const seed = JSON.parse(await readFile(new URL("../src/data/initialSite.json", import.meta.url), "utf8"));
const changed = title => {
    const site = structuredClone(seed);
    site.pages[0].title = title;
    return site;
};

function memoryStorage() {
    const values = new Map();
    return {
        values,
        failWrites: false,
        getItem(key) { return values.get(key) ?? null; },
        setItem(key, value) {
            if (this.failWrites) throw new Error("Quota exceeded");
            values.set(key, value);
        },
    };
}

test("saves nested drafts and restores them in a fresh adapter", () => {
    const backing = memoryStorage();
    const site = changed("Draft");
    site.pages[0].blocks.push({
        id: "layout", type: "grid", content: "", properties: { layout: { columns: 2 } },
        children: [{
            id: "inside", type: "image", content: "Uploaded portrait",
            properties: {
                src: "data:image/png;base64,AAAA",
                responsive: { mobile: { style: { width: 100 }, hidden: true } },
                animation: { preset: "fade" },
            },
        }],
    });
    createLocalSiteStorage(() => backing).saveDraft(site);
    assert.deepEqual(restoreDraft(createLocalSiteStorage(() => backing), seed), { site, error: null });
});

test("saving drafts and publishing snapshots use separate keys and values", () => {
    const backing = memoryStorage();
    const storage = createLocalSiteStorage(() => backing);
    assert.equal(storage.loadPublished(), null);
    storage.saveDraft(changed("First draft"));
    assert.equal(storage.loadPublished(), null);
    storage.publish(storage.loadDraft());
    storage.saveDraft(changed("Second draft"));
    assert.equal(storage.loadDraft().pages[0].title, "Second draft");
    assert.equal(storage.loadPublished().pages[0].title, "First draft");
    assert.notEqual(backing.getItem(draftKey), backing.getItem(publishedKey));
});

test("storage errors leave earlier snapshots intact and malformed drafts untouched on restore", () => {
    const backing = memoryStorage();
    const storage = createLocalSiteStorage(() => backing);
    storage.saveDraft(seed);
    storage.publish(seed);
    backing.failWrites = true;
    assert.throws(() => storage.saveDraft(changed("New draft")), /Quota/);
    assert.throws(() => storage.publish(changed("New publication")), /Quota/);
    assert.deepEqual(storage.loadDraft(), seed);
    assert.deepEqual(storage.loadPublished(), seed);
    backing.values.set(draftKey, "{broken");
    const recovery = restoreDraft(storage, seed);
    assert.equal(recovery.site, seed);
    assert.match(recovery.error.message, /JSON/);
    assert.equal(backing.getItem(draftKey), "{broken");
    assert.match(restoreDraft(createLocalSiteStorage(() => { throw Error("Blocked"); }), seed).error.message, /Blocked/);
});

test("validates stored documents and preserves document round trips", () => {
    assert.deepEqual(parseDocument(JSON.stringify(createDocument(seed))), seed);
    assert.throws(() => parseDocument("{"), /JSON/);
    assert.throws(() => parseDocument(JSON.stringify({ schemaVersion: 999, site: seed })), /version/);
    for (const [mutate, message] of [
        [site => { site.pages[1].slug = "dev"; }, /slug/],
        [site => { site.pages = site.pages.slice(1); }, /homepage/],
        [site => { site.pages[0].blocks[0].children = []; }, /layout/],
        [site => { site.pages[0].blocks[1].id = site.pages[0].blocks[0].id; }, /unique/],
        [site => { site.navigation[0].pageId = "missing"; }, /destination/],
    ]) {
        const site = structuredClone(seed);
        mutate(site);
        assert.throws(() => parseDocument(JSON.stringify({ schemaVersion: 1, site })), message);
    }
});

test("Supabase adapter exposes only the published read and refuses private keys", async () => {
    let call;
    const url = "https://example.supabase.co";
    const adapter = createSupabaseSiteStorage({
        url,
        publishableKey: "sb_publishable_test",
        request: async (target, options) => {
            call = { target, options };
            return { ok: true, json: async () => [{ document: createDocument(seed) }] };
        },
    });
    assert.deepEqual(Object.keys(adapter), ["loadPublished"]);
    assert.deepEqual(await adapter.loadPublished(), seed);
    assert.equal(call.target.pathname, "/rest/v1/website_versions");
    assert.equal(call.target.searchParams.get("order"), "version.desc");
    assert.equal(call.options.method, undefined);
    assert.equal(call.options.headers.apikey, "sb_publishable_test");
    assert.throws(() => createSupabaseSiteStorage({ url, publishableKey: "sb_secret_test" }), /publishable/);
});

test("migration seed matches the bundled site document", async () => {
    const sql = await readFile(new URL("../supabase/migrations/20261204000200_seed_portfolio.sql", import.meta.url), "utf8");
    assert.deepEqual(parseDocument(sql.split("$portfolio$")[1]), seed);
});
