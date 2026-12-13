export const mediaBucket = "portfolio-media";
export const mediaMaxBytes = 10_000_000;
export const mediaFileTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
export const mediaIdPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export async function inspectMediaFile(file) {
    if (!file?.size) throw new Error("Choose a non-empty image file.");
    if (file.size > mediaMaxBytes) throw new Error("Images must be 10 MB or smaller.");

    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const matches = (signature, offset = 0) => signature.every((byte, index) => byte === bytes[index + offset]);
    const text = (value, offset) => matches(Array.from(value, letter => letter.charCodeAt(0)), offset);

    if (matches([255, 216, 255])) return "image/jpeg";
    if (matches([137, 80, 78, 71, 13, 10, 26, 10])) return "image/png";
    if (text("GIF87a") || text("GIF89a")) return "image/gif";
    if (text("RIFF") && text("WEBP", 8)) return "image/webp";
    throw new Error("Choose a JPG, PNG, GIF or WebP image.");
}

export function referencedMediaIds(site) {
    const ids = new Set();
    const add = id => { if (typeof id === "string" && mediaIdPattern.test(id)) ids.add(id.toLowerCase()); };
    function walk(blocks) {
        for (const block of blocks) {
            add(block.properties?.mediaId);
            add(block.properties?.background?.mediaId);
            for (const project of block.properties?.projects ?? []) {
                for (const photo of project.gallery ?? []) add(photo.mediaId);
            }
            if (block.children) walk(block.children);
        }
    }
    for (const page of site.pages) {
        add(page.background?.mediaId);
        walk(page.blocks);
    }
    return ids;
}

export function mediaBackground(asset, background) {
    return { ...background, type: asset.mime_type === "image/gif" ? "gif" : "image", mediaId: asset.id, source: "" };
}

export function updateBackgroundValue(background, key, value) {
    const updated = { ...background, [key]: value };
    if (key === "source" || (key === "type" && value !== "image" && value !== "gif")) delete updated.mediaId;
    return updated;
}
