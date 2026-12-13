import { useEffect, useRef, useState } from "react";
import { FaImage } from "react-icons/fa";
import { useMediaSource } from "../components/useMediaSource";
import { mediaFileTypes } from "../data/mediaAssets";
import { mediaLibrary } from "../storage/mediaLibrary";

const fieldClass = "w-full rounded-md border border-text/25 bg-white p-2 text-sm";
const actionClass = "rounded-md border border-text/25 px-2 py-1.5 text-xs font-medium hover:bg-primary/60 disabled:opacity-40";

function MediaThumbnail({ asset, selected }) {
    const tile = useRef(null);
    const [visible, setVisible] = useState(false);
    const { url, error } = useMediaSource((visible || selected) && asset.status === "ready" ? asset.id : undefined);

    useEffect(() => {
        const observer = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return;
            setVisible(true);
            observer.disconnect();
        }, { rootMargin: "150px" });
        observer.observe(tile.current);
        return () => observer.disconnect();
    }, []);

    return (
        <span ref={tile} className="grid aspect-square w-full place-items-center overflow-hidden bg-background">
            {url ? <img src={url} alt="" className="size-full object-cover" />
                : <FaImage className={error ? "text-red-700" : "text-secondary"} aria-hidden="true" />}
        </span>
    );
}

function AssetDetails({ asset, protectedAsset, canAssignImage, canAssignBackground, canAssignProject, busy, onUpdate, onDelete, onAssign }) {
    const [name, setName] = useState(asset.name);
    const [alt, setAlt] = useState(asset.alt);
    const ready = asset.status === "ready";

    return (
        <div className="space-y-3 border-t border-text/15 pt-3">
            {ready ? (
                <>
                    <form className="space-y-2" onSubmit={event => {
                        event.preventDefault();
                        onUpdate(asset.id, { name, alt });
                    }}>
                        <label className="block space-y-1">
                            <span className="text-xs font-medium">Asset name</span>
                            <input className={fieldClass} value={name} maxLength={200} required onChange={event => setName(event.target.value)} />
                        </label>
                        <label className="block space-y-1">
                            <span className="text-xs font-medium">Default alt text</span>
                            <textarea className={fieldClass} rows={2} value={alt} maxLength={500} onChange={event => setAlt(event.target.value)} />
                        </label>
                        <button className={actionClass} type="submit" disabled={busy || !name.trim() || (name.trim() === asset.name && alt === asset.alt)}>Save details</button>
                    </form>
                    <div className="grid gap-1">
                        {canAssignImage && <button className={actionClass} disabled={busy} type="button" onClick={() => onAssign("image", asset)}>Use in selected image</button>}
                        {canAssignBackground && <button className={actionClass} disabled={busy} type="button" onClick={() => onAssign("block-background", asset)}>Use as selected layout background</button>}
                        {canAssignProject && <button className={actionClass} disabled={busy} type="button" onClick={() => onAssign("project-gallery", asset)}>Add to selected project gallery</button>}
                        <button className={actionClass} disabled={busy} type="button" onClick={() => onAssign("page-background", asset)}>Use as page background</button>
                    </div>
                </>
            ) : <p className="text-xs text-secondary">{asset.status === "deleting" ? "Deletion incomplete. Retry to remove this asset." : "Upload incomplete."}</p>}
            <button type="button" className={`${actionClass} text-red-800`} disabled={busy || protectedAsset} onClick={() => onDelete(asset)}>Delete asset</button>
            {protectedAsset && <p className="text-xs text-secondary">This asset is used by the draft or its undo history.</p>}
        </div>
    );
}

export function MediaLibrary({ canAssignImage, canAssignBackground, canAssignProject, isProtected, onAssign }) {
    const [assets, setAssets] = useState(null);
    const [search, setSearch] = useState("");
    const [selectedId, setSelectedId] = useState(null);
    const [refresh, setRefresh] = useState(0);
    const [busy, setBusy] = useState(false);
    const [transfer, setTransfer] = useState(null);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [dragOver, setDragOver] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        mediaLibrary.list(controller.signal).then(result => {
            if (!controller.signal.aborted) setAssets(result);
        }).catch(failure => {
            if (!controller.signal.aborted) setError(failure.message);
        });
        return () => controller.abort();
    }, [refresh]);

    async function upload(files) {
        if (busy || !files.length) return;
        setBusy(true);
        setError("");
        setMessage("");
        const failures = [];
        for (const [index, file] of files.entries()) {
            const info = { name: file.name, index: index + 1, total: files.length };
            setTransfer({ ...info, percent: 0 });
            try {
                const id = await mediaLibrary.upload(file, percent => setTransfer({ ...info, percent }));
                setSelectedId(id);
                setSearch("");
            } catch (failure) {
                failures.push(`${file.name}: ${failure.message}`);
            }
        }
        setTransfer(null);
        setBusy(false);
        setError(failures.join(" "));
        setRefresh(count => count + 1);
        if (failures.length < files.length) setMessage("Upload complete.");
    }

    async function update(id, values) {
        setBusy(true);
        setError("");
        setMessage("");
        try {
            const updated = await mediaLibrary.update(id, values);
            setAssets(previous => previous.map(asset => asset.id === id ? updated : asset));
            setMessage("Asset details saved.");
        } catch (failure) {
            setError(failure.message);
        } finally {
            setBusy(false);
        }
    }

    async function remove(asset) {
        if (isProtected(asset.id) || !window.confirm(`Delete “${asset.name}” from the media library?`)) return;
        setBusy(true);
        setError("");
        setMessage("");
        try {
            await mediaLibrary.remove(asset.id);
            setSelectedId(null);
            setMessage("Asset deleted.");
        } catch (failure) {
            setError(failure.message);
        } finally {
            setBusy(false);
            setRefresh(count => count + 1);
        }
    }

    const selected = assets?.find(asset => asset.id === selectedId);
    const query = search.trim().toLowerCase();
    const results = assets?.filter(asset => `${asset.name} ${asset.alt}`.toLowerCase().includes(query));

    return (
        <section className="min-h-0 flex-1 space-y-3 overflow-auto p-4" aria-labelledby="media-library-title">
            <h2 id="media-library-title" className="font-semibold">Media Library</h2>
            <label className="block space-y-1">
                <span className="text-xs font-medium">Search media</span>
                <input type="search" className={fieldClass} value={search} onChange={event => setSearch(event.target.value)} />
            </label>
            <div className={`rounded-md border border-dashed p-2 ${dragOver ? "border-text bg-primary/60" : "border-text/30"}`}
                onDragOver={event => {
                    if (!event.dataTransfer.types.includes("Files")) return;
                    event.preventDefault();
                    setDragOver(true);
                }}
                onDragLeave={event => {
                    if (!event.currentTarget.contains(event.relatedTarget)) setDragOver(false);
                }}
                onDrop={event => {
                    if (!event.dataTransfer.files.length) return;
                    event.preventDefault();
                    setDragOver(false);
                    void upload(Array.from(event.dataTransfer.files));
                }}>
                <label className="block cursor-pointer rounded px-2 py-2 text-center text-xs font-medium hover:bg-primary/60 focus-within:ring-2">
                    Choose or drop images
                    <input type="file" className="sr-only" multiple accept={mediaFileTypes.join(",")} disabled={busy}
                        onChange={event => {
                            const files = Array.from(event.target.files);
                            event.target.value = "";
                            void upload(files);
                        }} />
                </label>
                <p className="text-center text-[11px] text-secondary">JPG, PNG, GIF or WebP · 10 MB max</p>
            </div>
            {transfer && (
                <div className="space-y-1 text-xs" role="status">
                    <p className="break-all">{transfer.index}/{transfer.total} {transfer.name} · {transfer.percent}%</p>
                    <progress className="w-full accent-text" value={transfer.percent} max="100" aria-label="Upload progress" />
                </div>
            )}
            {error && <p className="break-words text-xs text-red-800" role="alert">{error}</p>}
            {message && <p className="text-xs text-secondary" role="status">{message}</p>}
            {results?.length ? (
                <ul className="grid grid-cols-2 gap-2">
                    {results.map(asset => (
                        <li key={asset.id} className="min-w-0">
                            <button type="button" aria-pressed={selectedId === asset.id} title={asset.name}
                                className="block w-full overflow-hidden rounded border border-text/20 text-left hover:border-text aria-pressed:border-text aria-pressed:bg-primary"
                                onClick={() => { setSelectedId(asset.id); setMessage(""); }}>
                                <MediaThumbnail asset={asset} selected={selectedId === asset.id} />
                                <span className="block truncate px-1 py-1 text-xs">{asset.name}</span>
                            </button>
                        </li>
                    ))}
                </ul>
            ) : <p className="text-xs text-secondary">{assets ? query ? "No matching assets." : "No media yet." : error ? "Media could not be loaded." : "Loading media…"}</p>}
            {error && <button type="button" className={actionClass} onClick={() => { setError(""); setRefresh(count => count + 1); }}>Refresh library</button>}
            {selected && <AssetDetails key={selected.id} asset={selected} protectedAsset={isProtected(selected.id)}
                canAssignImage={canAssignImage} canAssignBackground={canAssignBackground} canAssignProject={canAssignProject} busy={busy}
                onUpdate={update} onDelete={remove} onAssign={(target, asset) => {
                    onAssign(target, asset);
                    setMessage("Asset assigned to the draft.");
                }} />}
        </section>
    );
}
