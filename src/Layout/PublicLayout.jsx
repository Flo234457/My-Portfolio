import { Outlet } from "react-router-dom";
import { Navbar } from "./Navbar";

export function PublicLayout() {
    return (
        <div className="min-h-screen bg-background text-text">
            <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-6">
                <Navbar />
                <main>
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
