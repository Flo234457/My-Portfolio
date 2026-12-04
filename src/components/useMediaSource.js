import { createContext, useContext, useEffect, useState } from "react";
import { mediaLibrary, publishedMediaUrl } from "../storage/mediaLibrary";
import { getBackgroundProps } from "../data/visualEffects";

export const MediaPreviewContext = createContext(false);

export function useMediaSource(id) {
    const privatePreview = useContext(MediaPreviewContext);
    const [download, setDownload] = useState(null);

    useEffect(() => {
        if (!id || !privatePreview || !mediaLibrary) return;
        const controller = new AbortController();
        let url;
        mediaLibrary.download(id, controller.signal).then(blob => {
            if (controller.signal.aborted) return;
            url = URL.createObjectURL(blob);
            setDownload({ id, url });
        }).catch(() => {
            if (!controller.signal.aborted) setDownload({ id, error: "Image unavailable" });
        });

        return () => {
            controller.abort();
            if (url) URL.revokeObjectURL(url);
        };
    }, [id, privatePreview]);

    if (!id) return {};
    if (!privatePreview) return { url: publishedMediaUrl(id) };
    return download?.id === id ? download : {};
}

export function useMediaBackground(settings) {
    const { url } = useMediaSource(settings?.mediaId);
    return getBackgroundProps(settings, url);
}
