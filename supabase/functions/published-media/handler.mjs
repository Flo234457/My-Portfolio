const idPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);

export function createPublishedMediaHandler(download) {
    return async request => {
        const unavailable = () => new Response("Image unavailable", {
            status: 404, headers: { "Cache-Control": "no-store" },
        });
        if (request.method !== "GET") return new Response(null, { status: 405, headers: { Allow: "GET" } });
        const id = new URL(request.url).searchParams.get("id");
        if (!idPattern.test(id ?? "")) return unavailable();
        try {
            const response = await download(id.toLowerCase(), request.signal);
            const type = response.headers.get("Content-Type")?.split(";")[0].trim();
            if (!response.ok || !allowedTypes.has(type)) {
                await response.body?.cancel();
                return unavailable();
            }
            return new Response(response.body, {
                headers: {
                    "Content-Type": type,
                    "Cache-Control": "public, max-age=300",
                    "X-Content-Type-Options": "nosniff",
                    "Cross-Origin-Resource-Policy": "cross-origin",
                },
            });
        } catch {
            return unavailable();
        }
    };
}
