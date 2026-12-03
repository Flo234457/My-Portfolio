import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Navbar } from "./Layout/Navbar";
import { Index } from "./pages/index";

function App() {
    return (
        <BrowserRouter>
            <div className="min-h-screen bg-background text-text">
                <div className="max-w-6xl mx-auto px-6">
                    <Navbar />

                    <main>
                        <Routes>
                            <Route path="/" element={<Index />} />
                        </Routes>
                    </main>
                </div>
            </div>
        </BrowserRouter>
    );
}

export default App;