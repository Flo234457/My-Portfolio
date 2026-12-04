import { useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Navbar } from "./Layout/Navbar";
import { Index } from "./pages/index";
import { PageRenderer } from "./pages/PageRenderer";

function App() {
    const [editMode, setEditMode] = useState(false);

    return (
        <BrowserRouter>
            <div className="min-h-screen bg-background text-text">
                <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-6">
                    <Navbar />

                    <main>
                        <Routes>
                            <Route
                                path="/"
                                element={
                                    <Index
                                        editMode={editMode}
                                        onToggleEditMode={() => setEditMode(active => !active)}
                                    />
                                }
                            />
                            <Route path="/:slug" element={<PageRenderer />} />
                        </Routes>
                    </main>
                </div>
            </div>
        </BrowserRouter>
    );
}

export default App;
