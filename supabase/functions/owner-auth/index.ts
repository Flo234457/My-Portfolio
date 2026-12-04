import { isIP } from "node:net";
import { createOwnerAuthHandler, retrySeconds } from "./handler.mjs";
import { verifyTurnstile } from "./turnstile.mjs";

const read = (name: string) => Deno.env.get(name)?.trim() ?? "";
const url = read("SUPABASE_URL").replace(/\/$/, "");
const adminKey = read("SUPABASE_SERVICE_ROLE_KEY");
const anonKey = read("SUPABASE_ANON_KEY");
const ownerEmail = read("OWNER_EMAIL");
const ownerId = read("OWNER_USER_ID").toLowerCase();
const appOrigins = read("OWNER_APP_ORIGINS").split(",").map(value => value.trim()).filter(Boolean);
const digestSecret = read("OWNER_OTP_SECRET");
const emailKey = read("RESEND_API_KEY");
const sender = read("OWNER_OTP_FROM");
const turnstileSecret = read("TURNSTILE_SECRET_KEY");
const configured = !!(url && adminKey && anonKey && ownerEmail && ownerId && emailKey && sender
    && appOrigins.length && digestSecret.length >= 32);
const digestKey = configured
    ? crypto.subtle.importKey("raw", new TextEncoder().encode(digestSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
    : null;

class UpstreamError extends Error {
    status: number;
    retryAfter: number;
    constructor(response: Response) {
        super("Authentication service request failed");
        this.status = response.status;
        this.retryAfter = retrySeconds(response.headers.get("Retry-After"));
    }
}

async function post(endpoint: string, key: string, body: unknown) {
    const response = await fetch(`${url}${endpoint}`, {
        method: "POST",
        signal: AbortSignal.timeout(10000),
        headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    if (!response.ok) throw new UpstreamError(response);
    return response.status === 204 ? null : await response.json();
}

function rpc(name: string, body: unknown) {
    return post(`/rest/v1/rpc/${name}`, adminKey, body);
}

const handler = createOwnerAuthHandler({
    origins: appOrigins,
    clientIP(request: Request) {
        if (!configured) return null;
        // The managed Cloudflare ingress must overwrite this header; never trust X-Forwarded-For.
        const ip = request.headers.get("cf-connecting-ip")?.trim() ?? "";
        const version = isIP(ip);
        return version === 6 ? new URL(`http://[${ip}]`).hostname : version === 4 ? ip : null;
    },
    async digest(value: string) {
        if (!digestKey) throw new Error("Authentication is not configured");
        const bytes = await crypto.subtle.sign("HMAC", await digestKey, new TextEncoder().encode(value));
        return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
    },
    checkTurnstile: (token: string, hostname: string) => verifyTurnstile({ token, hostname, secret: turnstileSecret }),
    async claimTurnstile(token: string) {
        const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
        const hex = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
        return rpc("claim_owner_turnstile_token", { p_digest: hex });
    },
    reserve: (ipHash: string) => rpc("reserve_owner_otp", { p_ip_hash: ipHash, p_owner_id: ownerId, p_owner_email: ownerEmail }),
    async issue() {
        // Recovery issues an email OTP for an existing user and cannot create an account.
        const data = await post("/auth/v1/admin/generate_link", adminKey, { type: "recovery", email: ownerEmail });
        if (data.id !== ownerId) throw new Error("Unexpected owner");
        return { code: data.email_otp, tokenHash: data.hashed_token };
    },
    store: (id: string, digest: string, token: string) => rpc("store_owner_otp", { p_id: id, p_digest: digest, p_token_hash: token }),
    async deliver(code: string, id: string) {
        const response = await fetch("https://api.resend.com/emails", {
            method: "POST",
            signal: AbortSignal.timeout(10000),
            headers: {
                Authorization: `Bearer ${emailKey}`, "Content-Type": "application/json",
                "Idempotency-Key": `portfolio-owner/${id}`,
            },
            body: JSON.stringify({
                from: sender, to: [ownerEmail], subject: "Portfolio sign-in code",
                text: `Your portfolio verification code is ${code}. It expires in five minutes. If you did not request it, you can ignore this message.`,
            }),
        });
        if (!response.ok) throw new UpstreamError(response);
    },
    consume: (id: string, digest: string) => rpc("consume_owner_otp", { p_id: id, p_digest: digest }),
    async verify(tokenHash: string) {
        const session = await post("/auth/v1/verify", anonKey, { type: "recovery", token_hash: tokenHash })
            .catch(error => {
                if (error.status === 400 || error.status === 401 || error.status === 403) return null;
                throw error;
            });
        if (session?.user?.id !== ownerId || !session.access_token || !session.refresh_token) return null;
        // The token came directly from Supabase Auth, not from the caller.
        const segment = session.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
        const claims = JSON.parse(atob(segment.padEnd(Math.ceil(segment.length / 4) * 4, "=")));
        await rpc("authorize_owner_session", { p_session_id: claims.session_id, p_owner_id: ownerId });
        return session;
    },
});

Deno.serve(handler);
