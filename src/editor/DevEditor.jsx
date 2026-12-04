import { EditorToolbar } from "./EditorToolBar";
import { EditorSidebar } from "./EditorSidebar";
import { EditorCanvas } from "./EditorCanvas";
import { PropertiesPanel } from "./PropertiesPanel";

export const DevEditor = () => {
    return (
        <div className="grid h-dvh grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-background text-text">
            <EditorToolbar />

            <main className="grid min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] md:grid-cols-[12rem_minmax(0,1fr)_14rem] md:grid-rows-[minmax(0,1fr)]">
                <EditorSidebar />
                <EditorCanvas />
                <PropertiesPanel />
            </main>

        </div>
    );
};
