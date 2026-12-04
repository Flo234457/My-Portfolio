import assert from "node:assert/strict";
import test from "node:test";
import { createOwnerAuthHandler, retrySeconds } from "../supabase/functions/owner-auth/handler.mjs";
import { checkOwnerSession, restoreOwnerSession } from "../src/auth/ownerSession.js";
import { createDraftWriter, createOwnerSiteStorage } from "../src/storage/ownerSiteStorage.js";

const origin = "https://portfolio.example";
const send = (handler, body, requestOrigin = origin, ip = "192.0.2.1") => handler(new Request("https://example.test/owner-auth", {
    method: "POST",
    headers: { Origin: requestOrigin, "Content-Type": "application/json", "cf-connecting-ip": ip },
    body: JSON.stringify(body),
}));

function fixture(overrides = {}) {
    let deliveryCount = 0;
    const challenges = new Map();
    const handler = createOwnerAuthHandler({
        origins: [origin],
        clientIP: request => request.headers.get("cf-connecting-ip") || null,
        digest: value => value,
        reserve: () => 0,
        issue: () => ({ code: "012345", tokenHash: "auth-token-hash" }),
        store: (id, digest, token) => challenges.set(id, { digest, token, failures: 0 }),
        deliver: () => deliveryCount++,
        consume: (id, digest) => {
            const challenge = challenges.get(id);
            if (!challenge || challenge.failures >= 5) return null;
            if (challenge.digest !== digest) {
                challenge.failures++;
                return null;
            }
            challenges.delete(id);
            return challenge.token;
        },
        verify: token => {
            assert.equal(token, "auth-token-hash");
            return { access_token: "access", refresh_token: "refresh", user: { email: "private@example.test" } };
        },
        ...overrides,
    });
    return { handler, deliveries: () => deliveryCount };
}

test("sends an opaque challenge only and exchanges a single-use six-digit code for session tokens", async () => {
    const { handler, deliveries } = fixture();
    const requested = await send(handler, { action: "request" });
    assert.equal(requested.status, 202);
    const { challenge, retryAfter, ...rest } = await requested.json();
    assert.equal(retryAfter, 60);
    assert.deepEqual(rest, {});
    assert.equal(deliveries(), 1);
    assert.equal((await send(handler, { action: "verify", challenge, code: "912345" })).status, 401);
    const verified = await send(handler, { action: "verify", challenge, code: "012345" });
    assert.equal(verified.status, 200);
    assert.deepEqual(await verified.json(), { access_token: "access", refresh_token: "refresh" });
    assert.equal((await send(handler, { action: "verify", challenge, code: "012345" })).status, 401);
});

test("a denied reservation returns HTTP 429 and sends no email, including parallel requests", async () => {
    let requests = 0;
    const { handler, deliveries } = fixture({
        reserve: () => ++requests === 1 ? 0 : 240,
    });
    const responses = await Promise.all(Array.from({ length: 5 }, () => send(handler, { action: "request" })));
    assert.equal(responses.filter(response => response.status === 202).length, 1);
    for (const response of responses.filter(response => response.status === 429)) {
        assert.equal(response.headers.get("Retry-After"), "240");
        assert.equal((await response.json()).retryAfter, 240);
    }
    assert.equal(responses.filter(response => response.status === 429).length, 4);
    assert.equal(deliveries(), 1);
    assert.equal(retrySeconds("15"), 15);
});

test("denies missing proxy IP, unapproved origins, unexpected methods and providers' rate limits", async () => {
    const { handler, deliveries } = fixture({ issue: () => { throw Object.assign(new Error("provider"), { status: 429, retryAfter: 80 }); } });
    assert.equal((await send(handler, { action: "request" }, "https://other.example")).status, 403);
    assert.equal((await send(handler, { action: "request" }, origin, "")).status, 503);
    assert.equal((await handler(new Request("https://example.test/owner-auth", { headers: { Origin: origin } }))).status, 405);
    const limited = await send(handler, { action: "request" });
    assert.equal(limited.status, 429);
    assert.equal(limited.headers.get("Retry-After"), "80");
    assert.equal(deliveries(), 0);
});

test("restores only sessions independently authorised by the owner RPC", async () => {
    const session = { access_token: "token", user: { id: "owner" } };
    const client = {
        auth: { getSession: async () => ({ data: { session } }) },
        rpc: async name => {
            assert.equal(name, "is_website_owner");
            return { data: true };
        },
    };
    assert.equal(await restoreOwnerSession(client), session);
    assert.equal(await checkOwnerSession({ rpc: async () => ({ data: false }) }, session), null);
    assert.equal(await checkOwnerSession({ rpc: async () => ({ data: true, error: "rejected" }) }, session), null);
    assert.equal(await checkOwnerSession({}, null), null);
});

test("serializes saves and publishes the matching saved revision before later edits", async () => {
    const calls = [];
    const storage = {
        async saveDraft(site, revision) { calls.push(["save", site, revision]); return revision + 1; },
        async publish(revision) { calls.push(["publish", revision]); },
    };
    const writer = createDraftWriter(storage, "initial", 8);
    await Promise.all([writer.save("first"), writer.publish("publish this"), writer.save("after")]);
    assert.deepEqual(calls, [["save", "first", 8], ["save", "publish this", 9], ["publish", 10], ["save", "after", 10]]);
    assert.equal(writer.saved, "after");
});

test("owner storage reports revision conflicts and does not publish an unsuccessful save", async () => {
    const called = [];
    const adapter = createOwnerSiteStorage({
        rpc: async name => {
            called.push(name);
            return { error: { code: "40001" } };
        },
    });
    const valid = { pages: [{ id: "home", slug: "", title: "Home", blocks: [] }], navigation: [] };
    const writer = createDraftWriter(adapter, null, 2);
    await assert.rejects(writer.publish(valid), /newer draft/);
    assert.deepEqual(called, ["save_website_draft"]);
    assert.equal(writer.revision, 2);
});
