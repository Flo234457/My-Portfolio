import { Navigate } from "react-router-dom";
import { useAuth } from "./authContext";

export function ProtectedRoute({ children }) {
    const { checking, session } = useAuth();
    if (checking) return <p className="p-6" role="status">Checking owner session…</p>;
    if (!session) return <Navigate to="/" replace state={{ ownerSignIn: true }} />;
    return children;
}
