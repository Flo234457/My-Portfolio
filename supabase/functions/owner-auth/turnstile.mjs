export const otpTurnstileAction = "owner_otp";

export async function verifyTurnstile({ token, secret, hostname, request = fetch, now = Date.now }) {
    if (!secret) throw new Error("Turnstile is unavailable");
    const response = await request("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret, response: token }),
        signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error("Turnstile is unavailable");
    const result = await response.json();
    if (typeof result?.success !== "boolean") throw new Error("Invalid Turnstile response");
    if (!result.success) {
        const codes = result["error-codes"];
        if (Array.isArray(codes) && codes.length && codes.every(code =>
            code === "invalid-input-response" || code === "timeout-or-duplicate"
        )) return false;
        throw new Error("Turnstile verification is unavailable");
    }
    const age = now() - Date.parse(result.challenge_ts);
    return result.hostname === hostname && result.action === otpTurnstileAction && age >= -30_000 && age < 300_000;
}
