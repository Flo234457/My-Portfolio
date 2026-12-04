import assert from "node:assert/strict";
import test from "node:test";
import { inspectMediaFile, mediaBackground, mediaMaxBytes, referencedMediaIds, updateBackgroundValue } from "../src/data/mediaAssets.js";
import { getBackgroundProps } from "../src/data/visualEffects.js";
import { createDocument, parseDocument } from "../src/storage/siteDocument.js";
import { createMediaLibraryStorage } from "../src/storage/mediaLibraryStorage.js";
import { createHistory, historyReducer } from "../src/editor/historyState.js";
import { createPublishedMediaHandler } from "../supabase/functions/published-media/handler.mjs";

const imageId = "e8ff06af-ea85-47a2-8980-245dab2ca270";
const gifId = "8bcc96e0-858a-453c-afd9-03cfbb1e94e6";
const png = new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], "header.png", { type: "image/png" });
const gif = new File(["GIF89a"], "animated.gif", { type: "image/gif" });

test("detects images by file signature and enforces the 10 MB limit", async () => {
    assert.equal(await inspectMediaFile(png), "image/png");
    assert.equal(await inspectMediaFile(gif), "image/gif");
    assert.equal(await inspectMediaFile(new File([new Uint8Array([255, 216, 255])], "a.jpg")), "image/jpeg");
    assert.equal(await inspectMediaFile(new File(["RIFF0000WEBP"], "a.webp")), "image/webp");
    await assert.rejects(inspectMediaFile(new File(["<svg/>"], "fake.png", { type: "image/png" })), /Choose a JPG/);
    await assert.rejects(inspectMediaFile(new File([], "empty.gif")), /non-empty/);
    await assert.rejects(inspectMediaFile({ size: mediaMaxBytes + 1 }), /10 MB/);
});

test("assignments stay in the document as stable refs and are reversible through history", () => {
    const site = { pages: [{ id: "home", slug: "", title: "Home", blocks: [] }], navigation: [] };
    const withMedia = structuredClone(site);
    withMedia.pages[0].background = mediaBackground({ id: gifId, mime_type: "image/gif" }, { position: "top" });
    withMedia.pages[0].blocks.push({ id: 1, type: "column", content: "", children: [
        { id: 2, type: "image", content: "Portrait", properties: { mediaId: imageId } },
    ] });
    const edited = historyReducer(createHistory(site), { type: "edit", update: withMedia });
    assert.deepEqual(referencedMediaIds(edited.present), new Set([gifId, imageId]));
    assert.deepEqual(historyReducer(edited, { type: "undo" }).present, site);
    assert.deepEqual(parseDocument(JSON.stringify(createDocument(withMedia))), withMedia);
    assert.equal(updateBackgroundValue(withMedia.pages[0].background, "source", "/new.png").mediaId, undefined);
    assert.equal(updateBackgroundValue(withMedia.pages[0].background, "type", "solid").mediaId, undefined);
    assert.equal(updateBackgroundValue(withMedia.pages[0].background, "position", "bottom").mediaId, gifId);
    const styles = getBackgroundProps(withMedia.pages[0].background, "blob:https://example.test/preview");
    assert.match(styles.style["--motion-background"], /blob:/);
    assert.equal(styles.style["--static-background"], "none");
    withMedia.pages[0].background.mediaId = "not-a-uuid";
    assert.throws(() => createDocument(withMedia), /Invalid media reference/);
});

test("registers an asset, reports real transfer progress and completes the upload in order", async () => {
    const steps = [];
    const client = {
        storage: { from: () => ({}) },
        rpc: async (method, args) => { steps.push([method, args]); return { data: imageId }; },
    };
    const service = createMediaLibraryStorage(client, async (id, file, type, progress) => {
        assert.equal(file, png);
        steps.push(["upload", id, type]);
        progress(45);
    });
    assert.equal(await service.upload(png, percent => steps.push(["progress", percent])), imageId);
    assert.deepEqual(steps, [
        ["create_media_asset", { p_name: "header.png", p_mime_type: "image/png", p_size_bytes: png.size }],
        ["upload", imageId, "image/png"],
        ["progress", 45],
        ["complete_media_upload", { p_id: imageId }],
    ]);
});

test("deletion stops before touching Storage when a saved document references the asset", async () => {
    const calls = [];
    const service = createMediaLibraryStorage({
        storage: { from: () => ({ remove: () => { throw new Error("must not delete"); } }) },
        rpc: async method => { calls.push(method); return { error: { code: "23503" } }; },
    });
    await assert.rejects(service.remove(imageId), /saved draft or published version/);
    assert.deepEqual(calls, ["begin_media_delete"]);
});

test("published asset streaming honours a Storage denial and rejects non-image responses", async () => {
    const request = id => new Request(`https://example.test/media?id=${id}`);
    const seen = [];
    const handler = createPublishedMediaHandler(async id => {
        seen.push(id);
        if (id === imageId) return new Response("denied", { status: 403 });
        return new Response("gif-bytes", { headers: { "Content-Type": "image/gif", "Set-Cookie": "ignored" } });
    });
    assert.equal((await handler(request("invalid"))).status, 404);
    assert.equal((await handler(request(imageId))).status, 404);
    const published = await handler(request(gifId));
    assert.equal(published.status, 200);
    assert.equal(published.headers.get("Content-Type"), "image/gif");
    assert.equal(published.headers.get("Set-Cookie"), null);
    assert.equal(await published.text(), "gif-bytes");
    assert.deepEqual(seen, [imageId, gifId]);
    const unsafe = createPublishedMediaHandler(async () => new Response("<html>", { headers: { "Content-Type": "text/html" } }));
    assert.equal((await unsafe(request(gifId))).status, 404);
});
