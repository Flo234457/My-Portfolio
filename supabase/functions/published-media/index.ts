import { createPublishedMediaHandler } from "./handler.mjs";

const url = Deno.env.get("SUPABASE_URL");
const anonKey = Deno.env.get("SUPABASE_ANON_KEY");

Deno.serve(createPublishedMediaHandler(async (id: string, signal: AbortSignal) => {
    if (!url || !anonKey) return new Response(null, { status: 503 });
    // Always use the anonymous role, even when a caller sends an owner token.
    return fetch(new URL(`/storage/v1/object/authenticated/portfolio-media/${id}`, url), {
        headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
        signal,
    });
}));
