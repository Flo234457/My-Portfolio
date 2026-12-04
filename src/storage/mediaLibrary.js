import { supabase } from "../auth/supabaseClient";
import { mediaBucket, mediaIdPattern } from "../data/mediaAssets";
import { createMediaLibraryStorage } from "./mediaLibraryStorage";

const projectUrl = import.meta.env.VITE_SUPABASE_URL;
const publicKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

async function uploadObject(id, file, type, onProgress) {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) throw new Error("Sign in again before uploading.");
    return new Promise((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open("POST", new URL(`/storage/v1/object/${mediaBucket}/${id}`, projectUrl));
        request.setRequestHeader("apikey", publicKey);
        request.setRequestHeader("Authorization", `Bearer ${data.session.access_token}`);
        request.setRequestHeader("Content-Type", type);
        request.setRequestHeader("Cache-Control", "no-store");
        request.setRequestHeader("x-upsert", "false");
        request.timeout = 120_000;
        request.upload.onprogress = event => {
            if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100));
        };
        request.onload = () => {
            if (request.status >= 200 && request.status < 300) return resolve();
            if (request.status === 413) return reject(new Error("Storage rejected the file size. Check the bucket and project limits."));
            if (request.status === 401 || request.status === 403) return reject(new Error("Storage denied the upload. Check your owner session and the media policies."));
            reject(new Error(`Storage rejected the upload (HTTP ${request.status}).`));
        };
        request.onerror = () => reject(new Error("The upload failed. Check your connection and try again."));
        request.ontimeout = () => reject(new Error("The upload timed out. Try again on a stable connection."));
        request.send(file);
    });
}

export const mediaLibrary = supabase ? createMediaLibraryStorage(supabase, uploadObject) : null;

export function publishedMediaUrl(id) {
    if (!projectUrl || !mediaIdPattern.test(id ?? "")) return undefined;
    const url = new URL("/functions/v1/published-media", projectUrl);
    url.searchParams.set("id", id.toLowerCase());
    return url.href;
}
