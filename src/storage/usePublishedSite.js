import { useEffect, useState } from "react";
import { initialSite } from "../data/pages";
import { localSiteStorage, publishedKey } from "./localSiteStorage";
import { createSupabaseSiteStorage } from "./supabaseSiteStorage";

const remoteConfigured = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);

function readLocalSnapshot() {
    if (remoteConfigured) return null;
    try {
        return localSiteStorage.loadPublished();
    } catch {
        return null;
    }
}

export function usePublishedSite() {
    const [site, setSite] = useState(() => readLocalSnapshot() ?? initialSite);

    useEffect(() => {
        let pending;
        async function refresh() {
            pending?.abort();
            const controller = new AbortController();
            pending = controller;
            let snapshot = readLocalSnapshot();
            if (!snapshot) {
                try {
                    const remote = createSupabaseSiteStorage({
                        url: import.meta.env.VITE_SUPABASE_URL,
                        publishableKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
                    });
                    snapshot = await remote?.loadPublished(controller.signal);
                } catch {
                    // The initial site is available if the optional database is unreachable.
                }
            }
            if (!controller.signal.aborted) setSite(snapshot ?? initialSite);
        }
        function handleStorage(event) {
            if (event.key === publishedKey || event.key === null) void refresh();
        }
        void refresh();
        window.addEventListener("storage", handleStorage);
        return () => {
            pending?.abort();
            window.removeEventListener("storage", handleStorage);
        };
    }, []);

    return site;
}
