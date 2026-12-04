import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase = url && key?.startsWith("sb_publishable_")
    ? createClient(url, key, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    })
    : null;

export async function ownerAuthRequest(body) {
    if (!supabase) throw new Error("Owner sign-in has not been configured.");
    const response = await fetch(new URL("/functions/v1/owner-auth", url), {
        method: "POST",
        headers: { apikey: key, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(45_000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = new Error(data.error || "Owner sign-in is unavailable.");
        if (response.status === 429) error.retryAfter = Number(response.headers.get("Retry-After") || data.retryAfter) || 60;
        throw error;
    }
    return data;
}
