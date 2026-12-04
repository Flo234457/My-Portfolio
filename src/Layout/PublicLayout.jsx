import { Outlet } from "react-router-dom";
import { Navbar } from "./Navbar";
import { ResponsiveSurface } from "../components/ResponsiveSurface";

export function PublicLayout() {
    return (
        <ResponsiveSurface className="min-h-screen bg-background text-text">
            <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-6">
                <Navbar />
                <main>
                    <Outlet />
                </main>
            </div>
        </ResponsiveSurface>
    );
}
