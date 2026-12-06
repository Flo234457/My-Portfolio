import { useEffect, useRef, useState } from "react";
import { ResponsiveSurface } from "../components/ResponsiveSurface";
import { Navbar } from "../Layout/Navbar";
import { getNavigationLinks } from "../data/siteNavigation";
import { SitePageContent } from "../pages/PageRenderer";

export function DraftPreview({ site, pageId, onClose }) {
    const dialog = useRef(null);
    const [activeId, setActiveId] = useState(pageId);
    const home = site.pages.find(page => page.slug === "");
    const page = site.pages.find(candidate => candidate.id === activeId) ?? home;

    useEffect(() => {
        if (!dialog.current.open) dialog.current.showModal();
    }, []);

    function followDraftLink(event) {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const anchor = event.target.closest("a[href]");
        if (!anchor || anchor.target === "_blank") return;
        const target = new URL(anchor.href);
        if (target.origin !== window.location.origin) return;
        if (target.pathname === "/dev") {
            event.preventDefault();
            onClose();
            return;
        }
        const next = site.pages.find(candidate => `/${candidate.slug}` === target.pathname);
        if (next) {
            event.preventDefault();
            setActiveId(next.id);
        }
    }

    return (
        <dialog ref={dialog} onClose={onClose} aria-labelledby="draft-preview-title"
            className="m-auto max-h-none h-dvh w-full max-w-none overflow-auto bg-background text-text">
            <header className="sticky top-0 z-30 flex items-center justify-between bg-text px-4 py-2 text-cream">
                <h2 id="draft-preview-title" className="font-semibold">Draft preview</h2>
                <button type="button" className="rounded px-2 py-1 hover:bg-white/15" onClick={onClose}>Back to editor</button>
            </header>
            <ResponsiveSurface className="min-h-screen">
                <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-6">
                    <Navbar
                        links={getNavigationLinks(site.pages, site.navigation)}
                        selectedPageId={page.id}
                        onSelectPage={setActiveId}
                        homePageId={home.id}
                        allowExternal
                    />
                    <main key={page.id} onClickCapture={followDraftLink}><SitePageContent page={page} pages={site.pages} preview /></main>
                </div>
            </ResponsiveSurface>
        </dialog>
    );
}
