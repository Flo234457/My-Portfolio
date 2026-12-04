import assert from "node:assert/strict";
import test from "node:test";
import { createOwnerAuthHandler, retrySeconds } from "../supabase/functions/owner-auth/handler.mjs";
import { verifyTurnstile } from "../supabase/functions/owner-auth/turnstile.mjs";
import { checkOwnerSession, restoreOwnerSession } from "../src/auth/ownerSession.js";
import { createDraftWriter, createOwnerSiteStorage } from "../src/storage/ownerSiteStorage.js";

const origin = "https://portfolio.example";
const otpRequest = { action: "request", turnstileToken: "test-token" };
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
        checkTurnstile: () => true,
        claimTurnstile: () => true,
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
    const requested = await send(handler, otpRequest);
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
    const responses = await Promise.all(Array.from({ length: 5 }, () => send(handler, otpRequest)));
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
    assert.equal((await send(handler, otpRequest, "https://other.example")).status, 403);
    assert.equal((await send(handler, otpRequest, origin, "")).status, 503);
    assert.equal((await handler(new Request("https://example.test/owner-auth", { headers: { Origin: origin } }))).status, 405);
    const limited = await send(handler, otpRequest);
    assert.equal(limited.status, 429);
    assert.equal(limited.headers.get("Retry-After"), "80");
    assert.equal(deliveries(), 0);
});

const now = Date.parse("2026-12-04T12:00:00Z");
const validCheck = { success: true, hostname: "portfolio.example", action: "owner_otp", challenge_ts: new Date(now).toISOString() };

function siteverify(reply) {
    return (token, hostname) => verifyTurnstile({
        token, hostname, now: () => now, secret: "test-secret",
        request: async (url, options) => {
            assert.equal(url, "https://challenges.cloudflare.com/turnstile/v0/siteverify");
            assert.equal(options.method, "POST");
            assert.deepEqual(JSON.parse(options.body), { secret: "test-secret", response: token });
            return reply();
        },
    });
}

test("validates the hostname, action and token age before claiming a token or reserving email", async () => {
    for (const result of [
        { success: false, "error-codes": ["invalid-input-response"] },
        { success: false, "error-codes": ["timeout-or-duplicate"] },
        { ...validCheck, hostname: "preview.example" },
        { ...validCheck, action: "other" },
        { ...validCheck, challenge_ts: new Date(now - 300_000).toISOString() },
        { ...validCheck, challenge_ts: "invalid" },
    ]) {
        let claims = 0;
        let reservations = 0;
        const { handler, deliveries } = fixture({
            checkTurnstile: siteverify(() => Response.json(result)),
            claimTurnstile: () => { claims++; return true; },
            reserve: () => { reservations++; return 0; },
        });
        assert.equal((await send(handler, otpRequest)).status, 400);
        assert.equal(claims, 0);
        assert.equal(reservations, 0);
        assert.equal(deliveries(), 0);
    }
});

test("requires a token and rejects simultaneous replay even when Siteverify approves both requests", async () => {
    const redeemed = new Set();
    let reservations = 0;
    const { handler, deliveries } = fixture({
        checkTurnstile: siteverify(() => Response.json(validCheck)),
        claimTurnstile(token) {
            if (redeemed.has(token)) return false;
            redeemed.add(token);
            return true;
        },
        reserve: () => { reservations++; return 0; },
    });
    assert.equal((await send(handler, { action: "request" })).status, 400);
    assert.equal((await send(handler, { ...otpRequest, turnstileToken: "x".repeat(2049) })).status, 400);
    const responses = await Promise.all([send(handler, otpRequest), send(handler, otpRequest)]);
    assert.deepEqual(responses.map(response => response.status).sort(), [202, 400]);
    assert.equal(reservations, 1);
    assert.equal(deliveries(), 1);
});

test("fails closed when Siteverify or the redemption store is unavailable", async () => {
    const fail = () => { throw new Error("offline"); };
    for (const [reply, claim] of [
        [fail, () => true],
        [() => new Response(null, { status: 503 }), () => true],
        [() => Response.json({ success: false, "error-codes": ["internal-error"] }), () => true],
        [() => Response.json(validCheck), fail],
    ]) {
        let reservations = 0;
        const { handler, deliveries } = fixture({
            checkTurnstile: siteverify(reply),
            claimTurnstile: claim,
            reserve: () => { reservations++; return 0; },
        });
        assert.equal((await send(handler, otpRequest)).status, 503);
        assert.equal(reservations, 0);
        assert.equal(deliveries(), 0);
    }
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
