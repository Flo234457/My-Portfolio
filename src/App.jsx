import { BrowserRouter, Routes, Route } from "react-router-dom";
import { PublicLayout } from "./Layout/PublicLayout";
import { PageRenderer } from "./pages/PageRenderer";
import { DevEditor } from "./editor/DevEditor";

function App() {
    return (
        <BrowserRouter>
            <Routes>
                <Route element={<PublicLayout />}>
                    <Route index element={<PageRenderer />} />
                    <Route path=":slug" element={<PageRenderer />} />
                </Route>
                <Route path="/dev" element={<DevEditor />} />
            </Routes>
        </BrowserRouter>
    );
}

export default App;
