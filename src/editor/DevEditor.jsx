import { useState } from "react";
import { pages } from "../data/pages";
import { EditorToolbar } from "./EditorToolBar";
import { EditorSidebar } from "./EditorSidebar";
import { EditorCanvas } from "./EditorCanvas";
import { PropertiesPanel } from "./PropertiesPanel";

const homePage = { slug: "", title: "Home" };
const editorPages = [homePage, ...pages];

export const DevEditor = () => {
    const [selectedSlug, setSelectedSlug] = useState(homePage.slug);
    const selectedPage = editorPages.find(page => page.slug === selectedSlug);

    return (
        <div className="grid h-dvh grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-background text-text">
            <EditorToolbar />

            <main className="grid min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] md:grid-cols-[12rem_minmax(0,1fr)_14rem] md:grid-rows-[minmax(0,1fr)]">
                <EditorSidebar
                    pages={editorPages}
                    selectedSlug={selectedSlug}
                    onSelectPage={setSelectedSlug}
                />
                <EditorCanvas key={selectedSlug} page={selectedPage} />
                <PropertiesPanel />
            </main>

        </div>
    );
};
