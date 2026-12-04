import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { PublicLayout } from "./Layout/PublicLayout";
import { PageRenderer } from "./pages/PageRenderer";
import { AuthProvider } from "./auth/AuthProvider";
import { ProtectedRoute } from "./auth/ProtectedRoute";

const DevEditor = lazy(() => import("./editor/DevEditor").then(module => ({ default: module.DevEditor })));

function App() {
    return (
        <BrowserRouter>
            <AuthProvider>
                <Routes>
                    <Route element={<PublicLayout />}>
                        <Route index element={<PageRenderer />} />
                        <Route path=":slug" element={<PageRenderer />} />
                    </Route>
                    <Route path="/dev" element={
                        <ProtectedRoute>
                            <Suspense fallback={<p className="p-6" role="status">Opening editor…</p>}>
                                <DevEditor />
                            </Suspense>
                        </ProtectedRoute>
                    } />
                </Routes>
            </AuthProvider>
        </BrowserRouter>
    );
}

export default App;
