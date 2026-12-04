const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function retrySeconds(value) {
    if (/^\d+$/.test(value ?? "")) return Math.max(1, Number(value));
    const date = Date.parse(value ?? "");
    return Number.isNaN(date) ? 60 : Math.max(1, Math.ceil((date - Date.now()) / 1000));
}

async function readBody(request) {
    const reader = request.body?.getReader();
    if (!reader) throw new Error("Missing body");
    const decoder = new TextDecoder();
    let text = "";
    let bytes = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) return JSON.parse(text + decoder.decode());
        bytes += value.byteLength;
        if (bytes > 4096) {
            await reader.cancel();
            throw new Error("Request too large");
        }
        text += decoder.decode(value, { stream: true });
    }
}

export function createOwnerAuthHandler({ origins, clientIP, digest, checkTurnstile, claimTurnstile, reserve, issue, store, deliver, consume, verify }) {
    return async request => {
        const origin = request.headers.get("origin");
        const headers = {
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Access-Control-Allow-Headers": "content-type, apikey",
            "Access-Control-Expose-Headers": "Retry-After",
            "Cache-Control": "no-store",
            Vary: "Origin",
        };
        if (origins.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
        const reply = (status, body, extra) => Response.json(body, { status, headers: { ...headers, ...extra } });
        const limited = seconds => reply(429, { error: "Please wait before trying again.", retryAfter: seconds }, { "Retry-After": String(seconds) });

        if (!origins.includes(origin)) return reply(403, { error: "Origin not allowed." });
        if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
        if (request.method !== "POST") return reply(405, { error: "Method not allowed." }, { Allow: "POST, OPTIONS" });

        let body;
        try {
            body = await readBody(request);
        } catch {
            return reply(400, { error: "Invalid request." });
        }

        try {
            if (body?.action === "request") {
                const token = body.turnstileToken;
                const invalid = () => reply(400, { error: "Complete the security check again before requesting a code." });
                if (typeof token !== "string" || !token.trim() || token.length > 2048) return invalid();
                const ip = clientIP(request);
                if (!ip) return reply(503, { error: "Sign-in is unavailable." });
                if (!await checkTurnstile(token, new URL(origin).hostname)) return invalid();
                if (await claimTurnstile(token) !== true) return invalid();
                const wait = await reserve(await digest(`ip:${ip}`));
                if (wait > 0) return limited(wait);
                const { code, tokenHash } = await issue();
                if (!/^\d{6}$/.test(code) || !tokenHash) throw new Error("Invalid Auth configuration");
                const id = crypto.randomUUID();
                await store(id, await digest(`otp:${id}:${code}`), tokenHash);
                await deliver(code, id);
                return reply(202, { challenge: id, retryAfter: 60 });
            }

            if (body?.action !== "verify" || typeof body.challenge !== "string" || !uuid.test(body.challenge)
                || typeof body.code !== "string" || !/^\d{6}$/.test(body.code)) {
                return reply(400, { error: "Enter the six-digit verification code." });
            }
            const id = body.challenge.toLowerCase();
            const token = await consume(id, await digest(`otp:${id}:${body.code}`));
            const session = token && await verify(token);
            if (!session) return reply(401, { error: "This code is invalid or expired. Request a new code if needed." });
            return reply(200, { access_token: session.access_token, refresh_token: session.refresh_token });
        } catch (error) {
            if (error?.status === 429) return limited(error.retryAfter ?? 60);
            return reply(503, { error: "Sign-in is temporarily unavailable." });
        }
    };
}
