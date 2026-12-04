import { Outlet } from "react-router-dom";
import { Navbar } from "./Navbar";
import { ResponsiveSurface } from "../components/ResponsiveSurface";
import { getNavigationLinks } from "../data/siteNavigation";
import { usePublishedSite } from "../storage/usePublishedSite";

export function PublicLayout() {
    const site = usePublishedSite();
    return (
        <ResponsiveSurface className="min-h-screen bg-background text-text">
            <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-6">
                <Navbar links={getNavigationLinks(site.pages, site.navigation)} />
                <main>
                    <Outlet context={site} />
                </main>
            </div>
        </ResponsiveSurface>
    );
}
