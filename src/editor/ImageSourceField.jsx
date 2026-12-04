import { useEffect, useRef, useState } from "react";

const fieldClass = "w-full rounded-md border border-text/25 bg-white p-2 text-sm";
const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
const jpegSignature = [255, 216, 255];

async function readImage(file) {
    const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    const matches = signature => signature.every((byte, index) => byte === bytes[index]);
    const type = matches(pngSignature) ? "image/png" : matches(jpegSignature) ? "image/jpeg" : null;
    if (!type) throw new Error("Choose a JPG or PNG image.");

    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Could not read the image. Try choosing it again."));
        reader.readAsDataURL(file.slice(0, file.size, type));
    });
}

export function ImageSourceField({ source = "", onChange }) {
    const request = useRef(0);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const uploaded = source.startsWith("data:image/");

    useEffect(() => () => { request.current++; }, []);

    async function upload(event) {
        const file = event.target.files[0];
        event.target.value = "";
        if (!file) return;

        const id = ++request.current;
        setError("");
        setLoading(true);
        try {
            const image = await readImage(file);
            if (request.current === id) onChange(image);
        } catch (failure) {
            if (request.current === id) setError(failure.message);
        } finally {
            if (request.current === id) setLoading(false);
        }
    }

    function replaceSource(value) {
        request.current++;
        setError("");
        setLoading(false);
        onChange(value);
    }

    return (
        <div className="space-y-2">
            <label className="block space-y-1">
                <span className="text-sm font-medium">Upload image</span>
                <input type="file" className={fieldClass} accept=".jpg,.jpeg,.png,image/jpeg,image/png" onChange={upload} />
            </label>
            {loading && <p className="text-xs text-secondary" role="status">Reading image…</p>}
            {error && <p className="text-xs text-red-800" role="alert">{error}</p>}
            {uploaded && (
                <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-secondary">
                    <span>Uploaded image</span>
                    <button type="button" className="rounded px-1 py-1 underline hover:bg-primary/60" onClick={() => replaceSource("")}>Remove</button>
                </div>
            )}
            <label className="block space-y-1">
                <span className="text-sm font-medium">Image URL</span>
                <input
                    className={fieldClass}
                    value={uploaded ? "" : source}
                    placeholder={uploaded ? "Paste a URL to replace the upload" : undefined}
                    onChange={event => replaceSource(event.target.value)}
                />
            </label>
        </div>
    );
}
