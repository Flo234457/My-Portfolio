import { inspectMediaFile, mediaBucket } from "../data/mediaAssets.js";

function checked({ data, error }) {
    if (error?.code === "23503") throw new Error("This asset is used by a saved draft or published version.");
    if (error?.code === "42501") throw new Error("Your owner session no longer has access. Sign in again.");
    if (error?.code === "22023") throw new Error("Storage could not confirm the file. Refresh the library and try again.");
    if (error) throw new Error(error.message || "The media library request failed.");
    return data;
}

export function createMediaLibraryStorage(client, uploadObject) {
    const bucket = client.storage.from(mediaBucket);
    const rpc = async (name, args) => checked(await client.rpc(name, args));
    const columns = "id,name,alt,mime_type,size_bytes,status,created_at";
    return {
        async list(signal) {
            const assets = [];
            for (let offset = 0; ; offset += 100) {
                const query = client.from("media_assets").select(columns)
                    .order("created_at", { ascending: false }).order("id").range(offset, offset + 99);
                const batch = checked(await (signal ? query.abortSignal(signal) : query));
                assets.push(...batch);
                if (batch.length < 100) return assets;
            }
        },
        async upload(file, onProgress) {
            const type = await inspectMediaFile(file);
            const id = await rpc("create_media_asset", {
                p_name: Array.from(file.name.trim()).slice(0, 200).join("") || "Image",
                p_mime_type: type,
                p_size_bytes: file.size,
            });
            await uploadObject(id, file, type, onProgress);
            await rpc("complete_media_upload", { p_id: id });
            return id;
        },
        async update(id, { name, alt }) {
            return checked(await client.from("media_assets").update({ name: name.trim(), alt })
                .eq("id", id).select(columns).single());
        },
        async remove(id) {
            await rpc("begin_media_delete", { p_id: id });
            const result = await bucket.remove([id]);
            if (String(result.error?.statusCode) !== "404") checked(result);
            await rpc("finish_media_delete", { p_id: id });
        },
        async download(id, signal) {
            return checked(await bucket.download(id, {}, { signal, cache: "no-store" }));
        },
    };
}
