import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { supabase } from "../auth/supabaseClient";
import { localSiteStorage } from "../storage/localSiteStorage";
import { createDraftWriter, createOwnerSiteStorage } from "../storage/ownerSiteStorage";
import { useHistory } from "./useHistory";

const pendingDrafts = new Map();
const ownerStorage = supabase ? createOwnerSiteStorage(supabase) : null;

export function useDraftSite(ownerId) {
    const history = useHistory(null);
    const { present: site, edit: setSite, reset } = history;
    const [savedSite, setSavedSite] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [attempt, setAttempt] = useState(0);
    const [legacyDraft, setLegacyDraft] = useState(() => {
        try {
            return localSiteStorage.loadDraft();
        } catch {
            return null;
        }
    });
    const latest = useRef(null);
    const writer = useRef(null);
    const operation = useRef(0);

    useEffect(() => {
        const controller = new AbortController();
        ownerStorage.loadDraft(controller.signal).then(({ site: remote, revision }) => {
            if (controller.signal.aborted) return;
            const pending = pendingDrafts.get(ownerId);
            writer.current = createDraftWriter(ownerStorage, remote, pending?.revision ?? revision);
            setSavedSite(remote);
            reset(pending?.site ?? remote);
            setError(pending && pending.revision !== revision
                ? "Another session saved a newer draft. Your edits are still open."
                : "");
        }, failure => {
            if (!controller.signal.aborted) setError(failure.message);
        }).finally(() => {
            if (!controller.signal.aborted) setLoading(false);
        });
        return () => controller.abort();
    }, [ownerId, attempt, reset]);

    useLayoutEffect(() => {
        latest.current = site;
        if (site && site !== writer.current?.saved) pendingDrafts.set(ownerId, { site, revision: writer.current?.revision });
    }, [site, ownerId]);

    const save = useCallback(async (publish = false) => {
        const activeWriter = writer.current;
        const snapshot = latest.current;
        if (!activeWriter || !snapshot) return false;
        const id = ++operation.current;
        setSaving(true);
        setError("");
        try {
            if (publish) await activeWriter.publish(snapshot);
            else await activeWriter.save(snapshot);
            return true;
        } catch (failure) {
            if (id === operation.current) setError(failure.message);
            return false;
        } finally {
            if (activeWriter === writer.current) {
                setSavedSite(activeWriter.saved);
                if (latest.current === activeWriter.saved) pendingDrafts.delete(ownerId);
                else pendingDrafts.set(ownerId, { site: latest.current, revision: activeWriter.revision });
                if (id === operation.current) setSaving(false);
            }
        }
    }, [ownerId]);

    useEffect(() => {
        if (!site || (site === savedSite && !writer.current?.pending)) return;
        const timer = setTimeout(() => { void save(); }, 700);
        return () => clearTimeout(timer);
    }, [site, savedSite, save]);

    useEffect(() => {
        function beforeUnload(event) {
            if (!writer.current?.pending && latest.current === (writer.current?.saved ?? null)) return;
            event.preventDefault();
            event.returnValue = "";
        }
        window.addEventListener("beforeunload", beforeUnload);
        return () => window.removeEventListener("beforeunload", beforeUnload);
    }, []);

    return {
        site, setSite, history, save, loading, saving, error, legacyDraft,
        publish: () => save(true),
        retry: () => { setError(""); setLoading(true); setAttempt(value => value + 1); },
        restoreLegacy: () => { reset(legacyDraft); setLegacyDraft(null); },
        status: saving ? "Saving…" : error ? "Save error" : site !== savedSite ? "Unsaved changes" : "Saved",
    };
}
